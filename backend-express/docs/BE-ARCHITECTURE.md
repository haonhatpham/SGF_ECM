# Backend Architecture

## System Overview

```mermaid
graph TB
    subgraph Client
        React[React 19 + Vite]
    end

    subgraph Express API
        Middleware[Middleware<br/>JWT Verify]
        Router[Auth Router]
        Controller[Auth Controller]
        Service[Auth Service<br/>Prisma queries]
    end

    subgraph Database
        PG[(PostgreSQL)]
    end

    React -->|HTTP/REST| Middleware
    Middleware --> Router
    Router --> Controller
    Controller --> Service
    Service -->|Prisma| PG
```

**Architecture**: Monolith with feature-based folders
- Each feature = 1 folder (router + controller + service)
- Service calls Prisma directly — **no repository layer** (see BE-PROJECT-RULES §1)
- Easy to add more features later

---

## Folder Structure

```
src/
├── app.ts                          # Express app setup, register routers
├── server.ts                       # HTTP server bootstrap (listen)
│
├── config/
│   ├── database.ts                 # Prisma client singleton
│   ├── jwt.ts                      # JWT secret, expiration constants
│   └── app.ts                      # PORT, NODE_ENV
│
├── core/
│   └── prisma/
│       └── prisma.client.ts        # Prisma singleton export
│
├── shared/
│   ├── middleware/
│   │   ├── authenticate.ts         # JWT verification middleware (sets req.user)
│   │   └── requireRole.ts          # Role guard (throws AUTH_004) — use after authenticate
│   ├── errors/
│   │   ├── AppError.ts             # Base custom error class
│   │   └── errorHandler.ts         # Global Express error handler
│   ├── utils/
│   │   └── hash.util.ts            # bcrypt + SHA-256 helpers
│   └── types/
│       ├── response.type.ts
│       └── express.d.ts            # Augment req.user type
│
└── features/
    └── auth/                       # users, roles, permissions, refresh_tokens, JWT
```

---

## Auth Feature Structure

```
features/auth/
├── auth.router.ts                  # Express Router: POST /login, POST /refresh, GET /me, POST /logout
├── auth.controller.ts              # req/res handling, calls service
├── auth.service.ts                 # Business logic (login, refresh, me, logout), Prisma queries
├── auth.schema.ts                  # Zod schemas + inferred types (LoginInput, etc.)
├── types/
│   └── jwt-payload.type.ts         # { sub, roles, iat, exp }
└── CONTEXT.md
```

> **No repositories**: Prisma client is already the data access layer — call `prisma.user.findUnique()` directly inside the service.
>
> **No DTO files**: Zod schema + `z.infer<typeof LoginSchema>` covers both validation and typing in one place.

---

## Request Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Auth Router/Controller
    participant S as Auth Service
    participant DB as PostgreSQL

    C->>R: POST /auth/login
    R->>R: Validate body (zod)
    R->>S: login(email, password)
    S->>DB: prisma.user.findUnique({ include: userRoles.role })
    DB-->>S: User + roles
    S->>S: bcrypt.compare()
    S->>DB: prisma.refreshToken.create()
    S-->>R: { accessToken, user }
    R-->>C: 200 JSON + Set-Cookie
```

### Layer Responsibilities

| Layer       | Responsibility                                       |
| ----------- | ---------------------------------------------------- |
| Router      | Route definitions, apply middleware per route          |
| Controller  | req/res parsing, zod validation, response formatting   |
| Service     | Business logic + Prisma queries directly (no repository) |

### Login Flow (detailed)

```
POST /auth/login
    → auth.router.ts receives request
    → auth.controller.ts validates body with zod LoginSchema
    → auth.service.ts:
        1. prisma.user.findUnique({ where: { email }, include: userRoles.role }) → throw AUTH_001 if not found
        2. bcrypt.compare(password, passwordHash) → throw AUTH_001 if mismatch
        3. check is_active = true → throw AUTH_001 if deactivated
        4. jwt.sign({ sub: user.id, roles }) → accessToken (15m)
        5. crypto.randomBytes(64) → plainRefreshToken
        6. SHA-256 hash → tokenHash
        7. prisma.refreshToken.create({ userId, tokenHash, expiresAt, deviceName, ipAddress, userAgent })
        8. return { accessToken, user: { id, email, fullName, roles } }
    → controller sets httpOnly cookie, returns JSON
    → frontend reads `roles`, navigates by role (admin → /admin/dashboard, operator → /operator/orders, customer → /menu)
```

### Refresh Flow (detailed)

```
POST /auth/refresh
    → reads refreshToken from httpOnly cookie
    → auth.service.ts:
        1. SHA-256 hash cookie value → tokenHash
        2. refreshToken.findByHash(tokenHash) → throw AUTH_003 if not found
        3. check is_revoked = false → throw AUTH_003 if revoked
        4. check expires_at > NOW() → throw AUTH_002 if expired
        5. load user, check is_active = true
        6. jwt.sign({ sub: user.id, roles }) → new accessToken
        7. return { accessToken }
```

### Me Flow (detailed)

```
GET /auth/me
    → authenticate middleware: verify Bearer token → extract sub (user id)
    → auth.service.ts:
        1. prisma.user.findUnique({ id: sub, include: userRoles.role })
        2. check is_active = true
        3. return user profile (exclude passwordHash)
```

### Logout Flow (detailed)

```
POST /auth/logout
    → authenticate middleware: verify Bearer token
    → auth.service.ts:
        1. read refreshToken from httpOnly cookie
        2. if cookie present: SHA-256 hash → find by tokenHash → set is_revoked = true
        3. clearCookie('refreshToken')
        4. return success (idempotent — no error if cookie absent)
```

---

## Configuration

### Environment Variables

```bash
# Database (PostgreSQL)
DATABASE_URL=postgresql://user:password@localhost:5432/mydb

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# App
PORT=3000
NODE_ENV=development
```

### Config Files

```typescript
// config/database.ts — Prisma singleton
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
});

export default prisma;

// config/jwt.ts
export const jwtConfig = {
  secret: process.env.JWT_SECRET!,
  expiresIn: process.env.JWT_EXPIRES_IN ?? '15m',
  refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
};
```

### Secrets Handling

- ❌ Never commit `.env` to git
- ✅ Use `.env.example` as template
- ✅ Production: environment variables or secret manager

---

## Global Setup

```typescript
// app.ts
import express from 'express';
import cookieParser from 'cookie-parser';
import { errorHandler } from './shared/errors/errorHandler';
import { authRouter } from './features/auth/auth.router';

const app = express();

app.use(express.json());
app.use(cookieParser());

app.use('/api/v1/auth', authRouter);

app.use(errorHandler); // must be last

export default app;
```

```typescript
// server.ts
import app from './app';

const PORT = process.env.PORT ?? 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

---

## Key Patterns

### Error Handling

```typescript
// shared/errors/AppError.ts
export class AppError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number,
    public details?: object,
  ) {
    super(message);
  }
}

// shared/errors/errorHandler.ts
export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details ?? {} },
    });
  }
  console.error(err);
  return res.status(500).json({
    success: false,
    error: { code: 'SYS_001', message: 'Internal server error', details: {} },
  });
}
```

### JWT Middleware

```typescript
// shared/middleware/authenticate.ts
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AppError('AUTH_003', 'Token invalid', 401);
  }
  try {
    const payload = jwt.verify(header.split(' ')[1], jwtConfig.secret);
    req.user = payload as JwtPayload;
    next();
  } catch {
    throw new AppError('AUTH_002', 'Token expired', 401);
  }
}
```

### Role Guard (authorization)

```typescript
// shared/middleware/requireRole.ts — allow only listed roles, else AUTH_004 (403)
export function requireRole(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const roles = req.user?.roles ?? [];
    if (!roles.some(r => allowedRoles.includes(r))) {
      throw new AppError('AUTH_004', 'Insufficient permissions', 403);
    }
    next();
  };
}

// Usage — chain after authenticate:
router.get('/admin/reports', authenticate, requireRole('admin'), reportsController);
router.patch('/orders/:id/status', authenticate, requireRole('admin', 'operator'), updateStatus);
```

> Guards by **role** (from JWT). Finer-grained `requirePermission` (using the seeded
> `permissions` / `role_permissions`) is the next step when business endpoints are added.

### Cookie Setup (in auth.controller.ts)

```typescript
res.cookie('refreshToken', plainToken, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/v1/auth/refresh',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});
```