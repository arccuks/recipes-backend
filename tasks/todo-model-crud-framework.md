# Model framework — `src/models/base/modelFactory.ts`

## Problem

Ten of the fourteen files in `src/models` re-implemented the same five bodies:

```
get<Name>ById   findUnique({ where: { id }, ...args })    -> map row
get<Name>s      findMany({ ...args })                     -> map rows
create<Name>    create({ data, ...args })                 -> map row
update<Name>    update({ where: { id }, data, ...args })  -> map row
delete<Name>    delete({ where: { id } })
```

Only three things differed per model: the Prisma delegate, the read `args`
(`include` / `select` / `omit` / `orderBy`), and the row-to-domain mapper. Everything else was
copy-paste, which is why the copies had drifted — `getTagById` was missing the `include` that
`getTags` had, and `create` / `update` returned rows without relations in every model.

Two further problems the callers felt:

- **Names encoded the model.** `getRoleById`, `getRoles`, `createRole`, `deleteRole` — every model
  invented its own five names, so callers had to remember a naming variant per model instead of one
  vocabulary.
- **Every model wrote its own `data` mappers.** `toCreateData` / `toUpdateData` were four to eight
  lines of `({ name, code }) => ({ name, code })` per model, restating the schema by hand.

## Design

`createModel` is a factory, not a base class — no inheritance, no decorators, no runtime registry. A
model file declares a config; the operations come back as a plain object:

```ts
export const tagModel = createModel({
    delegate: prisma.tags,        // any Prisma delegate
    args: withRecipes,            // include/select/omit — applied to every operation
    toEntity: toTag,              // row -> domain type; this is what fixes the generics
    createFields: ["name"],       // writable columns; updateFields defaults to these
});
```

That yields `tagModel.getById`, `.getAll`, `.findOne(where)`, `.findMany(where)`, `.create`,
`.update`, `.remove` — the same seven names on every model.

### No explicit type arguments

`createModel` takes four type parameters and every one is inferred:

- `Entity` and `Row` come from `toEntity: (row: TagRow) => Tag`. One annotated mapper fixes both.
- `CreateField` / `UpdateField` are `const` type parameters, so `createFields: ["name"]` infers the
  literal union `"name"` rather than widening to `string`.

Where a model needs no row mapping, the mapper is the identity and still carries the type:
`toEntity: (permission: Permission) => permission`.

### What the field lists replace

The two `toXData` mappers are gone. `createFields` is constrained to `WritableField<Entity, Row>`,
which the factory derives:

```ts
Exclude<keyof Entity & ScalarKey<Row>, "id">
```

— a key must exist on the **domain type** and on the **Prisma row**, must not be an array (that
excludes every relation), and must not be `id`. For `Recipe` that resolves to exactly
`"name" | "description" | "duration" | "portion"`, so the field list is checked against the schema
without naming a single Prisma input type.

Input types are derived from the same lists, with one rule: **nullable in the DB means optional in the
input.**

- `CreateInput` = `Pick<Entity, CreateField>` with nullable keys made optional
- `UpdateInput` = the same, plus a required `id`

So `tagModel.create` still requires `name` (`Tags.name` is `NOT NULL`) while
`loginAttemptModel.create` accepts a missing `ip`, which is what `authRoutes` passes (`req.ip` is
`string | undefined`).

`updateFields` exists for the case where create and update differ: role and permission accept `code`
on create but must ignore it on update, which is the pre-existing behaviour.

### Type safety, checked by negative test

A throwaway probe confirmed each of these is a compile error rather than a runtime surprise:

| written in the probe | compiler response |
| --- | --- |
| `createFields: ["nmae"]` | `Type '"nmae"' is not assignable to type '"name"'` |
| `createFields: ["recipes"]` (a relation) | rejected — arrays are excluded from `WritableField` |
| `createFields: ["id"]` | rejected — `id` is excluded |
| `createFields: ["duration"]` (another table's column) | rejected — not a key of `Tag` |
| `tagModel.create({})` | missing required `name` |
| `tagModel.create({ name: 5 })` | `number` not assignable to `string` |
| `tagModel.update({ name: "x" })` | missing required `id` |
| `tagModel.update({ id: 1, name: "x", nope: true })` | unknown property `nope` |

This is stricter than the hand-written models were: previously a relation name that also existed on
the Prisma create input would have type-checked and failed at runtime.

The one thing the factory cannot verify is Prisma's conditional result type for a dynamically spread
`args`, so it casts the delegate result to `Row` — once, in one file, instead of in fourteen. The
delegate itself needs no cast: `ModelDelegate` is a six-method structural type that Prisma delegates
satisfy as-is.

## Extending a model

The factory result is a plain object, so extra operations are a spread:

```ts
const base = createModel({ ... });

export const roleModel = {
    ...base,
    getByCode: (code: string): Promise<Role | null> =>
        base.findOne({ code } satisfies Prisma.RolesWhereInput),
};
```

`recipeModel` extends three ways at once: `search` turns `RecipeSearch` into a
`Prisma.RecipesWhereInput` and hands it to `base.findMany`, while `getByTagId` and
`getByIngredientId` are plain Prisma functions against other delegates that ignore the base entirely.
Adoption is per operation, so the factory can never block a model.

## Converted, and the name mapping

| old export | new call |
| --- | --- |
| `getTagById`, `getTags`, `createTag`, `updateTag`, `deleteTag` | `tagModel.getById` / `.getAll` / `.create` / `.update` / `.remove` |
| same shape for ingredient, permission, role, loginAttempt | `ingredientModel.*`, `permissionModel.*`, `roleModel.*`, `loginAttemptModel.*` |
| `getPermissionByCode` / `getRoleByCode` | `permissionModel.getByCode` / `roleModel.getByCode` |
| `getRecipeById`, `createRecipe`, `updateRecipe`, `deleteRecipe` | `recipeModel.getById` / `.create` / `.update` / `.remove` |
| `getRecipes(search)` | `recipeModel.search(params)` |
| `getRecipesByTagId` / `getRecipesByIngredientId` | `recipeModel.getByTagId` / `.getByIngredientId` |

Nine call sites updated: seven route files plus `roleService` and `priceComparisonService`.

The models are exported as `tagModel` / `roleModel`, not bare `tag` / `role`, because every route
handler already declares locals with those names (`const role = await roleModel.create(newRole)`).
A bare `role` export would be shadowed inside those blocks — and worse, `const role = await role.…`
is a use-before-declaration error, so the bare name would have forced ~18 local renames and stayed a
trap for future handlers.

Sizes: `permissionModel` 44 -> 18, `loginAttemptModel` 67 -> 23, `tagModel` 58 -> 40, `roleModel`
79 -> 42, `ingredientModel` 95 -> 48, `recipeModel` 209 -> 165. Six models: 552 -> 336, plus a
140-line base. The real win is that the five bodies exist once, so a change like "reads should include
relation counts" is one edit, and a new model is a config rather than five functions.

## Deliberately not converted

- ~~`rolePermissions`, `userRoleModel`, `recipeTagsModel`, `recipeImageModel` — join tables.~~
  Converted in round two, see below. The call for a second factory was wrong: `findMany(where)` and
  `updateFields` already cover foreign-key-scoped reads and partial updates.
- ~~`userModel` — every read exists twice, with and without `omit: { password: true }`.~~ Converted in
  round three, see below. Two instances were not needed: the base takes the omitting `args` and the two
  password-carrying reads are spread in.
- `shopProductPriceModel` — no id-keyed CRUD, and `replaceForIngredient` owns a transaction.

Those eight files still export flat functions, so the codebase is mixed until they are either
converted or given plain object exports of their own.

## Behaviour deltas (all additive)

1. `getTagById` now returns the tag's `recipes`. It was the only read in the family without the
   `include`, and one shared `args` applies to every read.
2. `create` / `update` now return relations too, because `args` applies to writes: `tagModel.create`
   returns `{ id, name, recipes: [] }` where `createTag` returned `{ id, name }`. Same for ingredient,
   role (`permissions: []`) and recipe.
3. `getByCode` uses `findFirst`. `Roles.code` is `@unique`, so it returns the same row `findUnique`
   did.
4. `loginAttemptModel.create` accepts fewer required fields than the old hand-written
   `LoginAttemptCreateModel` (all four columns are nullable in the schema, so all four are optional).
   That type was exported but used nowhere outside its own file, so it was dropped.

No response field was removed or renamed, so the frontend needs no change.

## Bug found and fixed en route

`loginAttemptRoutes.ts` imported `deleteTag` from `tagModel` and called it in
`DELETE /api/login-attempt/:id`. The endpoint deleted the **Tag** whose id matched the login-attempt
id — silent cross-table data loss — and answered `"Tag deleted successfully"`. `deleteLoginAttempt`
already existed and was unused. Now wired to `loginAttemptModel.remove`, with the messages corrected.

## Known dead code (pre-existing, untouched)

`recipeModel.getByTagId` and `.getByIngredientId` have no callers anywhere in `src`. They were dead
before this refactor too, under their old names. Left in place; worth deleting if nothing external
plans to use them.

## Verification

- `npx tsc --noEmit` — clean, except four pre-existing `src/services/imageService.ts` errors
  (`Cannot find namespace 'sharp'`) present on `HEAD` before these changes.
- `npm run lint` — clean.
- Negative-type probe — the eight mistakes in the table above all fail to compile.
- Ran every operation against the local MariaDB (`DB_MODE=LOCAL`, throwaway self-cleaning rows):
  create / getById / getAll / update / remove on tag, ingredient, permission, role, login attempt;
  `getByCode` on permission and role; `search` filtered and unfiltered; `getById` returning 11
  ingredients and 4 tags; `getByTagId`.
- Confirmed `updateFields` really excludes `code`: passing `code: "__ignored"` to
  `permissionModel.update` and `roleModel.update` left the stored code untouched — matching the old
  `updatePermission` / `updateRole`.
- Confirmed `pickDefined` skips `undefined`: `loginAttemptModel.create` with `ip: undefined` stored
  `null` instead of failing.
- Confirmed `findMany` applies its `where` (`name: "zzzz"` -> 0, no filter -> 10) and that `listArgs`
  ordering holds without leaking into `findUnique`, which Prisma would reject (301 login attempts
  descending, `getById` still fine).

# Round two — the join tables

Round one left the five join-table models alone, arguing they needed a second, smaller factory
(`create`, `remove`, `findByForeignKey`). That was wrong. Every capability they need already exists:

| what the join tables do | what round one thought was missing | what actually covers it |
| --- | --- | --- |
| `getRecipeTagsByRecipeId(recipeId)` | a `findByForeignKey` operation | `findMany({ recipeId })` |
| `updateRecipeImageSortOrder(id, sortOrder)` | partial update support | `updateFields: ["sortOrder"]` |
| `createRecipeTag` returning `void` | a `create` that returns nothing | returning the row is additive; no caller reads it |
| `getRolePermissionsByRoleId` returning a *projection* | — | a spread-in extra operation, same as `roleModel.getByCode` |

So the same factory took all five, and the vocabulary is now uniform across every id-keyed model.

## Converted

| old export | new call |
| --- | --- |
| `createRolePermission` / `deleteRolePermissions` | `rolePermissionModel.create` / `.remove(id)` |
| `getRolePermissionsByRoleId` | `rolePermissionModel.getPermissionsByRoleId` |
| `createUserRole` / `deleteUserRole` | `userRoleModel.create` / `.remove(id)` |
| `getUserRolesByUserId` | `userRoleModel.getRolesByUserId` |
| `createRecipeTag` / `deleteRecipeTag` / `getRecipeTagsByRecipeId` | `recipeTagModel.create` / `.remove` / `.findMany({ recipeId })` |
| `createRecipeImage` / `deleteRecipeImage` / `getRecipeImagesByRecipeId` | `recipeImageModel.create` / `.remove` / `.findMany({ recipeId })` |
| `updateRecipeImageSortOrder(id, sortOrder)` | `recipeImageModel.update({ id, sortOrder })` |
| `createRecipeIngredient` / `updateRecipeIngredient` / `deleteRecipeIngredient` | `recipeIngredientModel.create` / `.update` / `.remove` |
| `getRecipeIngredientsByRecipeId` | `recipeIngredientModel.findMany({ recipeId })` |
| `getRecipeIngredientById` | `recipeIngredientModel.getById` |

Six call sites updated: `recipeRoutes`, `rolePermissionRoutes`, `userRolesRoutes`, `roleRoutes`,
`userRoutes`, plus `recipeImageService` and `roleService`.

## Three things the conversion forced

**1. `args` and `listArgs` had to be split.** `recipeIngredientsWithIngredient` mixed `orderBy` with
`include`. As a single `args` it would reach `findUnique`, which Prisma rejects. The file now declares
the two halves separately and re-exports their union under the old name, because `recipeModel` spreads
it into a *nested* include where both belong:

```ts
const withIngredient = { include: { ingredient: true } } satisfies Prisma.RecipeIngredientsDefaultArgs;
const byIngredientId = { orderBy: { ingredientId: "asc" } } satisfies Prisma.RecipeIngredientsFindManyArgs;
export const recipeIngredientsWithIngredient = { ...withIngredient, ...byIngredientId };
```

**2. Two domain types were lying about nullability.** `UserRole` and `RolePermission` declared
`userId: number` / `roleId: number` / `permissionId: number` while all three columns are nullable in
`schema.prisma`. `WritableField<Entity, Row>` requires the key on both sides, so the mismatch surfaced
immediately. Both are now `type UserRole = UserRoles` / `type RolePermission = RolePermissions`,
matching how `permissionModel` and `loginAttemptModel` already alias their Prisma row. `RecipeImage`
became `= RecipeImages` for the same reason — the hand-written interface restated the row exactly.
Consequence: the two `/assign` routes now accept a body whose foreign keys may be null, which is what
the database has always allowed.

**3. The projection reads stay plain Prisma.** `getPermissionsByRoleId` and `getRolesByUserId` return
`PermissionWithRolePermissionId[]` / `RoleWithUserRoleId[]`, not the join row, and they use a `select`
the model's own `args` does not share. They are spread in beside the base, exactly as
`recipeModel.getByTagId` is.

## Behaviour deltas (all additive)

1. `create` returns the created row instead of `void` on all five. No caller reads it.
2. `recipeTagModel.create` / `.update` return the row with `tag` included;
   `recipeIngredientModel.create` / `.update` / `.getById` return it with `ingredient` included.
   Previously only the by-recipe list carried the relation.
3. `recipeIngredientModel.findMany` keeps the `ingredientId asc` ordering via `listArgs`;
   `recipeImageModel.findMany` keeps `sortOrder asc`. Neither ordering reaches `findUnique`.

Sizes: `rolePermissions` 65 -> 53, `userRoleModel` 76 -> 65, `recipeTagsModel` 52 -> 30,
`recipeImageModel` 53 -> 22, `recipeIngredientModel` 91 -> 47. Five models: 337 -> 217.

## Verification

- `npx tsc --noEmit` — clean apart from the same four pre-existing `imageService.ts` errors.
- `npm run lint` — clean.
- Ran a throwaway probe against the local MariaDB (`DB_MODE=LOCAL`, self-cleaning rows, 19 assertions,
  all passing, zero rows left behind): create / getById / findMany / remove on every one of the five;
  `getPermissionsByRoleId` and `getRolesByUserId` returning the projection with its
  `rolePermissionId` / `userRoleId` and nested permissions; `recipeImageModel.update({ id, sortOrder })`;
  `recipeIngredientModel.update` and its `Decimal -> number` mapping; `findMany` ordering correct on
  both ordered models while `getById` still works (proving `listArgs` does not leak into `findUnique`);
  and `recipeModel.getById` still assembling ingredients, tags and images after the `args`/`listArgs`
  split.

## Still hand-written

`userModel` (per-operation `omit`), `userRefreshTokenModel` and `shopProductPriceModel` (no id-keyed
CRUD; `replaceForIngredient` owns a transaction). Reasons unchanged from round one.

# Round three — `userModel` and `userRefreshTokenModel`

Round one called `userModel` off-limits because "every read exists twice, with and without
`omit: { password: true }`, so `args` is not shared across operations. Converting it needs either two
model instances or per-operation args, and getting it wrong leaks a password hash."

The premise was wrong in the same way round two's was. The reads are not symmetric — eight of the ten
omit the password and exactly two carry it. So the base takes the omitting `args`, and the two
outliers are spread in beside it, which is the pattern `roleModel.getByCode` already established:

```ts
const base = createModel({ delegate: prisma.users, args: withRolesWithoutPassword, ... });

const findWithPassword = async (where: Prisma.UsersWhereUniqueInput): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where, ...withRoles });
    return user ? toUser(user) : null;
};
```

One model instance, one row mapper, no per-operation args machinery.

## Three decisions worth recording

**1. `password` is in `createFields` but deliberately NOT in `updateFields`.**
`userRoutes` does `updateUser(req.body as User)`. `User.password` is optional, so a client that PUTs
`{ id, password: "plaintext" }` would overwrite the bcrypt hash with plaintext if `update` accepted the
field. The old hand-written `updateUser` enumerated four columns for exactly this reason;
`updateFields: ["name", "surname", "email", "loginAttempts"]` is the same guard, now stated once.
Writing the hash stays a separate privileged operation, `userModel.setPasswordHash`. The same reasoning
keeps `username` out.

**2. `create` is overridden rather than inherited.** Every `Users` column is nullable, so the derived
`CreateInput` would make `username`, `name`, `surname` and `email` all optional — weaker than the
`UserCreate` the services pass today. The override keeps the guarantee and the uniform name:

```ts
create: ({ passwordHash, ...user }: UserCreate): Promise<User> =>
    base.create({ ...user, password: passwordHash }),
```

`UserCreate.passwordHash` is kept (not renamed to `password`) on purpose: hashing lives in
`passwordService`, and the field name is what tells a caller the model wants a hash, never a plaintext.

**3. `UserRow` is the omitted payload plus an optional `password`.**

```ts
type UserRow = Prisma.UsersGetPayload<typeof withRolesWithoutPassword> & {
    password?: string | null;
};
```

Typing it as the full payload would have claimed `password: string | null` on rows that genuinely lack
the key. This shape is honest in both directions — base rows match it with the key absent, the two
`WithPassword` rows match it with the key present — and it still exposes `password` to
`WritableField`, which `createFields` needs.

## Converted

| old export | new call |
| --- | --- |
| `createUser` | `userModel.create` |
| `getUserById` / `getUsers` / `deleteUser` | `userModel.getById` / `.getAll` / `.remove` |
| `getUserByUsername` / `getUserByEmail` / `getUserByOAuthId` | `userModel.getByUsername` / `.getByEmail` / `.getByOAuthId` |
| `getUserByIdWithPassword` / `getUserByUsernameWithPassword` | `userModel.getByIdWithPassword` / `.getByUsernameWithPassword` |
| `updateUser` | `userModel.update` |
| `setUserPasswordHash` | `userModel.setPasswordHash` |
| `setUserLoginAttempts(id, n)` | `userModel.update({ id, loginAttempts: n })` |
| `getUserRefreshTokenById` / `getUserRefreshTokens` | `userRefreshTokenModel.getById` / `.getAll` |
| `createUserRefreshToken` / `updateUserRefreshToken` / `deleteUserRefreshToken` | `userRefreshTokenModel.create` / `.update` / `.remove` |
| `getUserRefreshTokenByUserId` | `userRefreshTokenModel.findMany({ userId })` |
| `getUserRefreshTokenByHash` | `userRefreshTokenModel.getByHash` |
| `getUserRefreshTokenByUserIdAndDeviceId` | `userRefreshTokenModel.getByUserIdAndDeviceId` |
| `getUnidentifiedUserRefreshTokenIdsForDevice` | `userRefreshTokenModel.getUnidentifiedIdsForDevice` |
| `deleteUserRefreshTokens` / `deleteUserRefreshTokenByUserIdAndId` / `deleteExpiredUserRefreshTokens` | `.removeMany` / `.removeByUserIdAndId` / `.removeExpired` |
| `claimUserRefreshTokenSlot` / `updateUserRefreshTokenHashIfUnchanged` | `.claimSlot` / `.replaceHashIfUnchanged` |

Eight call sites updated: `authRoutes`, `userRoutes`, `userProfileRoutes`, `userDeviceRoutes`,
`tokenService`, `userAccountService`, `loginPolicyService`, `oauthService`.

`userRefreshTokenModel` needed no special handling — eight of its fourteen operations came straight
from the factory, and the six that stayed are `deleteMany` / `updateMany` / custom-`select` shapes the
factory does not model. `UserRefreshTokenCreate` was dropped: the derived `CreateInput` is the same
type (`userId`, `refreshTokenHash`, `expiresAt` required; the two nullable device columns optional).

## Behaviour deltas

1. `loginPolicyService` now goes through `userModel.update`, which carries the shared `args` — so each
   login-attempt write costs two extra batched relation queries and returns the user instead of `void`.
   Accepted: it is a rate-limited path, and the alternative is a bespoke name for a plain column write.
2. No response field changed. `getUsers` / `getUserById` / login / refresh payloads are byte-identical.

Sizes: `userModel` 185 -> 111, `userRefreshTokenModel` 139 -> 96.

## Verification

- `npx tsc --noEmit` — clean apart from the four pre-existing `imageService.ts` errors.
- `npm run lint` — clean.
- **Model probe, 33 assertions, all passing.** The password ones matter most: `create`, `getById`,
  `getByUsername`, `getByEmail`, `getAll`, `update` and `setPasswordHash` all return objects with no
  `password` **key** (`"password" in user === false`, not merely `undefined`), while
  `getByIdWithPassword` / `getByUsernameWithPassword` return the hash and still assemble roles. Also
  confirmed `update` fed a `User` carrying `password: "PLAINTEXT-INJECTED"` and `username: "__hijacked"`
  — the shape `userRoutes` actually passes from `req.body` — left both columns untouched.
- **SQL-level check on the `omit`**, because a returned object is not proof a column was excluded:

  ```
  omitted read: SELECT `Users`.`id`, `name`, `surname`, `username`, `email`, `loginAttempts`, ...
  WithPassword: SELECT `Users`.`id`, `name`, `surname`, `username`, `password`, `email`, ...
  ```

- **Live end-to-end auth run** against the local DB on a throwaway port, 11 assertions, all passing:
  wrong password -> 401 and the attempt counter increments; correct password -> 200, counter cleared,
  no `password` in the response, session row persisted against the device id; `/auth/refresh` rotates;
  replaying the superseded token returns 200 from the grace window rather than a 500; `/auth/logout`
  deletes the row and a later refresh is refused with 403.
- Zero probe rows left behind; all probe files deleted.

One probe assertion failed on the first run and was my test's bug, not the code's: I passed
`deviceId: "probe-device"`, and `readDeviceId` correctly rejected it as malformed because it is not a
UUID. Re-run with a real UUID, it passes.

## Still hand-written

`shopProductPriceModel` only — no id-keyed CRUD, and `replaceForIngredient` owns a transaction.
