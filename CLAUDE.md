# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Node.js Express backend for a recipe management application, built with TypeScript and SQLite. The API provides authentication, user management, recipe CRUD operations, and role-based access control.

## Common Commands

```bash
# Development
npm run dev          # Start dev server with nodemon (watches src/)
npm run debug        # Debug mode with Node inspector on port 9229

# Build
npm run build        # Bundle to dist/ using Vercel NCC

# Production
npm start            # Run compiled dist/index.js
```

Note: There is no test suite configured in this project.

## Architecture

### Layered Structure

```
src/
├── routes/      # Express route handlers (API endpoints)
├── models/      # Database operations with generic baseModel
├── services/    # Business logic (JWT, auth, file/image handling)
├── middleware/  # JWT authentication and role authorization
├── config/      # Database connection, auth config
└── enums/       # TypeScript enums (Roles, Tables, Id)
```

### Key Patterns

**Base Model Pattern**: `models/baseModel.ts` provides generic CRUD functions (`getById`, `getAll`, `create`, `update`, `remove`) that entity-specific models extend.

**Authentication Flow**:
- JWT access tokens (configurable expiry, default 15m) + refresh tokens (31 days)
- `authMiddleware.ts` exports `authenticateJWT()` and `authorizeRole(requiredRole)`
- Login attempts tracked and blocked after configurable max failures
- Refresh tokens hashed with bcrypt and stored with device info

**Image Handling**: Base64 uploads in routes → `fileService.ts` for storage → `imageService.ts` for compression (Sharp, threshold 300KB)

### Database

SQLite database at `./db/recipes2.sqlite`. Schema includes:
- User management: `Users`, `Roles`, `Permissions`, `UserRoles`, `RolePermissions`
- Content: `Recipes`, `Ingredients`, `Tags` with junction tables
- Tracking: `LoginAttempts`, `UserRefreshTokens`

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
ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET
ACCESS_TOKEN_SECRET_EXPIRES_IN, REFRESH_TOKEN_SECRET_EXPIRES_IN
PORT, ORIGINS (comma-separated CORS origins)
LOGIN_REATTEMPT_COUNT, LOGIN_REATTEMPT_TIME
SESSION_SECRET, FRONTEND_URL
```

## Notes

- TypeScript strict mode enabled
- Some user-facing messages are in Latvian
- Uploaded images stored in `./uploads/`
