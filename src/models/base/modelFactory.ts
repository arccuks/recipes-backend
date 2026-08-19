export interface ModelDelegate {
    findUnique(args: object): Promise<unknown>;
    findFirst(args: object): Promise<unknown>;
    findMany(args: object): Promise<unknown>;
    create(args: object): Promise<unknown>;
    update(args: object): Promise<unknown>;
    delete(args: object): Promise<unknown>;
}

type ScalarKey<Row> = {
    [Key in keyof Row]-?: NonNullable<Row[Key]> extends readonly unknown[]
        ? never
        : Key;
}[keyof Row];

export type WritableField<Entity, Row> = Exclude<
    keyof Entity & ScalarKey<Row>,
    "id"
>;

type NullableKey<Fields> = {
    [Key in keyof Fields]-?: null extends Fields[Key] ? Key : never;
}[keyof Fields];

type NullablesOptional<Fields> = Omit<Fields, NullableKey<Fields>> &
    Partial<Pick<Fields, NullableKey<Fields>>>;

export type CreateInput<Entity, Field extends keyof Entity> = NullablesOptional<
    Pick<Entity, Field>
>;

export type UpdateInput<
    Entity extends { id: number },
    Field extends keyof Entity,
> = Pick<Entity, "id"> & NullablesOptional<Pick<Entity, Field>>;

export interface ModelConfig<
    Entity,
    Row,
    CreateField extends keyof Entity,
    UpdateField extends keyof Entity,
> {
    delegate: ModelDelegate;
    toEntity: (row: Row) => Entity;
    createFields: readonly CreateField[];
    updateFields?: readonly UpdateField[];
    args?: object;
    listArgs?: object;
}

export interface Model<Entity, Create, Update> {
    getById: (id: number) => Promise<Entity | null>;
    getAll: () => Promise<Entity[]>;
    findOne: (where: object) => Promise<Entity | null>;
    findMany: (where: object) => Promise<Entity[]>;
    create: (input: Create) => Promise<Entity>;
    update: (input: Update) => Promise<Entity>;
    remove: (id: number) => Promise<void>;
}

const pickDefined = <Fields extends object, Field extends keyof Fields>(
    source: Fields,
    fields: readonly Field[],
): Pick<Fields, Field> => {
    const data = {} as Pick<Fields, Field>;

    for (const field of fields) {
        if (source[field] !== undefined) data[field] = source[field];
    }

    return data;
};

export const createModel = <
    Entity extends { id: number },
    Row,
    const CreateField extends WritableField<Entity, Row>,
    const UpdateField extends WritableField<Entity, Row> = CreateField,
>({
    delegate,
    toEntity,
    createFields,
    updateFields,
    args = {},
    listArgs = {},
}: ModelConfig<Entity, Row, CreateField, UpdateField>): Model<
    Entity,
    CreateInput<Entity, CreateField>,
    UpdateInput<Entity, UpdateField>
> => {
    const updatableFields: readonly (CreateField | UpdateField)[] =
        updateFields ?? createFields;

    const toEntityOrNull = (row: unknown): Entity | null =>
        row === null || row === undefined ? null : toEntity(row as Row);

    const toEntities = (rows: unknown): Entity[] =>
        (rows as Row[]).map(toEntity);

    type WritableInput = Pick<Entity, CreateField | UpdateField>;

    return {
        getById: async (id) =>
            toEntityOrNull(
                await delegate.findUnique({ where: { id }, ...args }),
            ),

        getAll: async () =>
            toEntities(await delegate.findMany({ ...args, ...listArgs })),

        findOne: async (where) =>
            toEntityOrNull(await delegate.findFirst({ where, ...args })),

        findMany: async (where) =>
            toEntities(
                await delegate.findMany({ where, ...args, ...listArgs }),
            ),

        create: async (input) =>
            toEntity(
                (await delegate.create({
                    data: pickDefined(input as WritableInput, createFields),
                    ...args,
                })) as Row,
            ),

        update: async (input) =>
            toEntity(
                (await delegate.update({
                    where: { id: input.id },
                    data: pickDefined(input as WritableInput, updatableFields),
                    ...args,
                })) as Row,
            ),

        remove: async (id) => {
            await delegate.delete({ where: { id } });
        },
    };
};
