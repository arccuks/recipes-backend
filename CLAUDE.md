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
├── models/      # Database operations using Prisma
├── services/    # Business logic (JWT, auth, file/image handling)
├── middleware/  # JWT authentication and role authorization
├── config/      # Prisma client, auth config
├── enums/       # TypeScript enums (Roles, Id)
└── generated/   # Auto-generated Prisma client (do not edit)
```

### Key Patterns

**Prisma Models**: Models in `src/models/` wrap Prisma client calls. Each model file exports typed functions for database operations. Prisma client is configured in `config/prisma.ts` with MariaDB adapter.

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
