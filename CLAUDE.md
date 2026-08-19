# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Node.js Express backend for a recipe management application, built with TypeScript, Prisma ORM, and MariaDB. Provides authentication, user management, recipe CRUD operations, and role-based access control.

## Common Commands

```bash
# Development
npm run dev          # Start dev server with nodemon (watches src/)
npm run debug        # Debug mode with Node inspector on port 9229

# Build
npm run build        # Bundle to dist/ using Vercel NCC

# Production
npm start            # Run compiled dist/index.js

# Database
npm run db:up        # Start MariaDB container (docker compose up -d)
npm run db:down      # Stop MariaDB container
npm run prisma:generate  # Generate Prisma client after schema changes
npm run prisma:studio    # Open Prisma Studio GUI
npm run prisma:pull      # Pull schema from existing database
npm run prisma:push      # Push schema changes to database
```

Note: There is no test suite configured in this project.

## Architecture

### Layered Structure

```
src/
├── routes/      # Express route handlers (API endpoints)
├── models/      # Database operations using Prisma (base/ holds the CRUD factory)
├── services/    # Business logic (JWT, auth, file/image handling)
├── middleware/  # JWT authentication and role authorization
├── config/      # Prisma client, auth config
├── enums/       # TypeScript enums (Roles, Id)
└── generated/   # Auto-generated Prisma client (do not edit)
```

### Key Patterns

**Prisma Models**: Models in `src/models/` wrap Prisma client calls. Each model file exports typed functions for database operations. Prisma client is configured in `config/prisma.ts` with MariaDB adapter.

**Model factory**: `src/models/base/modelFactory.ts` exports `createModel`, which returns one object per model exposing `getById`, `getAll`, `findOne(where)`, `findMany(where)`, `create`, `update`, `remove` — so callers write `tagModel.getById(id)`, never `getTagById(id)`. Config: the Prisma delegate, `toEntity` (the row mapper — its signature is what infers `Entity` and `Row`, so no explicit type arguments are needed), `createFields` plus optional `updateFields` (writable columns, constrained to non-array non-`id` keys shared by the domain type and the Prisma row), shared read `args` (`include`/`select`/`omit`), and `listArgs` (`orderBy`, `findMany` only). Create/update input types are derived from the field lists, with nullable columns becoming optional properties. Extend a model by spreading it: `export const roleModel = { ...base, getByCode: (code) => base.findOne({ code }) }`. Used by every id-keyed model, including `userModel` (whose base `args` omit `password`, with `getByIdWithPassword` / `getByUsernameWithPassword` / `setPasswordHash` spread in beside it) and `userRefreshTokenModel`. Only `shopProductPriceModel` stays hand-written — it has no id-keyed CRUD and `replaceForIngredient` owns a transaction (rationale in `tasks/todo-model-crud-framework.md`).

**Authentication Flow**:

- JWT access tokens (configurable expiry, default 15m) + refresh tokens (31 days)
- `authMiddleware.ts` exports `authenticateJWT()` and `authorizeRole(requiredRole)`
- Login attempts tracked and blocked after configurable max failures
- Refresh tokens hashed with bcrypt and stored with device info

**Image Handling**: Base64 uploads in routes → `fileService.ts` for storage → `imageService.ts` for compression (Sharp, threshold 300KB)

### Database

MariaDB database running in Docker container. Schema defined in `prisma/schema.prisma`:

- User management: `Users`, `Roles`, `Permissions`, `UserRoles`, `RolePermissions`
- Content: `Recipes`, `Ingredients`, `Tags` with junction tables
- Tracking: `LoginAttempts`, `UserRefreshTokens`

Prisma client is generated to `src/generated/prisma/` - run `npm run prisma:generate` after schema changes.

**Local vs Production DB**: Set `DB_MODE=LOCAL` to load `.env.local` overrides for local development database. Without this flag, production `.env` values are used.

### API Routes

All routes prefixed with `/api/`:

- `/auth` - Login, logout, refresh, reset password, unblock
- `/oauth` - OAuth provider integration
- `/user`, `/profile` - User management
- `/recipe`, `/ingredient`, `/tag` - Recipe content
- `/role`, `/permission`, `/user-role`, `/role-permission` - RBAC

## Environment Variables

Required in `.env`:

```
# JWT
ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET
ACCESS_TOKEN_SECRET_EXPIRES_IN, REFRESH_TOKEN_SECRET_EXPIRES_IN

# Database (MariaDB)
DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_CONNECTION_LIMIT
DB_MODE  # Set to "LOCAL" to use .env.local overrides

# Server
PORT, ORIGINS (comma-separated CORS origins)
LOGIN_REATTEMPT_COUNT, LOGIN_REATTEMPT_TIME
SESSION_SECRET, FRONTEND_URL
```

## Notes

- TypeScript strict mode enabled
- Some user-facing messages are in Latvian
- Uploaded images stored in `./uploads/`
- CI/CD via GitHub Actions deploys to server on push to main

## Workflow Orchestration

### 1. Plan Mode Default

- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately
- Use plan mode for verification steps, not just building
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy

- Use subagents liberally to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- For complex problems, throw more compute at it via subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop

- After ANY correction from the user: update `tasks/lessons.md` with the pattern
- Write rules for yourself that prevent the same mistake
- Ruthlessly iterate on these lessons until mistake rate drops
- Review lessons at session start for relevant project

### 4. Verification Before Done

- Never mark a task complete without proving it works
- Diff behavior between main and your changes when relevant
- Ask yourself: "Would a staff engineer approve this?"
- Run tests, check logs, demonstrate correctness

### 5. Demand Elegance (Balanced)

- For non-trivial changes: pause and ask "is there a more elegant way?"
- If a fix feels hacky: "Knowing everything I know now, implement the elegant solution"
- Skip this for simple, obvious fixes -- don't over-engineer
- Challenge your own work before presenting it

### 6. Autonomous Bug Fixing

- When given a bug report: just fix it. Don't ask for hand-holding
- Point at logs, errors, failing tests -- then resolve them
- Zero context switching required from the user
- Go fix failing CI tests without being told how

---

## Task Management

1. **Plan First:** Write plan to `tasks/todo.md` with checkable items
2. **Verify Plan:** Check in before starting implementation
3. **Track Progress:** Mark items complete as you go
4. **Explain Changes:** High-level summary at each step
5. **Document Results:** Add review section to `tasks/todo.md`
6. **Capture Lessons:** Update `tasks/lessons.md` after corrections

---

## Core Principles

- **Simplicity First:** Make every change as simple as possible. Impact minimal code.
- **No Laziness:** Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact:** Changes should only touch what's necessary. Avoid introducing bugs.
- **Speak Up:** If you disagree with an approach, raise your concerns directly before proceeding. Don't silently comply — state the issue, explain the risk, and propose an alternative. After raising concerns, respect the user's final decision.
