# Backend Project Rules

## Tech Stack

| Technology | Version |
|------------|---------|
| Language   | TypeScript |
| Framework  | Express.js |
| ORM        | Prisma |
| Database   | PostgreSQL |

---

## 1. Feature Structure

```
src/
├── features/
│   └── auth/           # users, roles, permissions, refresh_tokens, JWT
├── shared/             # cross-feature utilities
│   ├── middleware/     # authenticate (JWT verify)
│   ├── errors/         # AppError, errorHandler
│   └── utils/          # helpers (hash, etc.)
└── config/             # jwt.ts, database.ts, app.ts
```

**Auth feature folder:**
```
features/auth/
├── auth.router.ts          # Route definitions
├── auth.controller.ts      # req/res, validation, response
├── auth.service.ts         # Business logic + Prisma queries
├── auth.schema.ts          # Zod schemas + z.infer<> types
├── types/
│   └── jwt-payload.type.ts
└── CONTEXT.md
```

> **No repositories**: call Prisma directly in service (`prisma.user.findUnique()`).
>
> **No DTO files**: use Zod schema + `z.infer<typeof Schema>` for both validation and types.

---

## 2. Naming Conventions

| Element           | Convention          | Example                        |
| ----------------- | ------------------- | ------------------------------ |
| Feature folders   | kebab-case          | `auth/`, `user-profile/`       |
| Files             | kebab-case          | `auth.service.ts`, `hash.util.ts` |
| Classes           | PascalCase          | `AppError`                     |
| Functions         | camelCase           | `hashToken()`, `signJwt()`     |
| Variables         | camelCase           | `userId`, `tokenHash`          |
| Constants         | UPPER_SNAKE_CASE    | `REFRESH_TOKEN_EXPIRES_MS`     |
| Zod schemas       | PascalCase + Schema | `LoginSchema`, `RefreshSchema` |
| Inferred types    | PascalCase + Input  | `LoginInput`, `RefreshInput`   |

---

## 3. Feature Rules

### Feature Boundaries

| Feature | Owns                                                                                          |
| ------- | --------------------------------------------------------------------------------------------- |
| auth    | users, roles, user_roles, permissions, role_permissions, refresh_tokens, JWT signing/verify   |

> **Roles**: `admin`, `operator`, `customer`. The login response returns `roles`; the **frontend** resolves which screen to navigate to (see `API_SPEC.md → Role-Based Routing`). The backend does not own frontend routes.
>
> **Permissions** (`permissions`, `role_permissions`) are scaffolding for future RBAC guards — the current login feature only signs `roles` into the JWT.

### Cross-Feature Communication (for future features)

```typescript
// ✅ DO: direct import of service/util (no DI container in Express)
import { hashToken } from '../../shared/utils/hash.util';

// ✅ DO: shared Prisma client
import prisma from '../../config/database';

// ✅ DO: event-based for async side effects
eventEmitter.emit('order.created', { orderId, userId });

// ❌ DON'T: circular imports between features
```

---

## 4. Code Patterns

### Error Handling

```typescript
// ✅ DO: throw AppError with code + status
throw new AppError('AUTH_001', 'Invalid credentials', 401);
throw new AppError('AUTH_003', 'Token invalid or revoked', 401);

// ✅ DO: let global errorHandler in app.ts catch everything
// ❌ DON'T: try/catch in every controller for known errors
```

### Validation (Zod)

```typescript
// auth.schema.ts
import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export type LoginInput = z.infer<typeof LoginSchema>;

// auth.controller.ts
const body = LoginSchema.safeParse(req.body);
if (!body.success) throw new AppError('SYS_002', 'Validation error', 400, body.error.flatten());
```

### Response Format

```typescript
// Success
res.status(200).json({ success: true, data: { ... }, message: 'Login successful' });

// Error (handled by errorHandler)
{ success: false, error: { code: 'AUTH_001', message: 'Invalid credentials', details: {} } }
```

### Service Pattern (Prisma direct)

```typescript
// ✅ DO: Prisma queries directly in service
async login(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { userRoles: { include: { role: true } } },
  });
  if (!user) throw new AppError('AUTH_001', 'Invalid credentials', 401);
  // ...
}

// ❌ DON'T: wrap Prisma in a separate repository class
```

### Logging

```typescript
// ✅ DO: simple console for now, structured later
console.info(`[AuthService] Login attempt: ${email}`);
console.error(`[AuthService] Failed login: ${email}`);
```

---

## 5. Anti-Patterns (DON'T)

| ❌ DON'T                                  | ✅ DO                                        |
| ----------------------------------------- | -------------------------------------------- |
| Business logic in controllers             | Keep logic in services                       |
| Create repository classes over Prisma     | Call `prisma.*` directly in service          |
| Create DTO classes with class-validator   | Use Zod schema + `z.infer<>`                 |
| Hardcode secrets                          | Use `.env` + `config/jwt.ts`                 |
| Store plain refresh tokens in DB          | Always hash before saving (`token_hash`)     |
| Delete refresh tokens on logout           | Set `is_revoked = true` (soft revoke)        |
| Return plain token in response body       | Send refresh token via httpOnly cookie only  |

---

## 6. Git Workflow

### Branch Naming

```
[type]/[feature]-[short-description]

feature/auth-login
feature/auth-refresh-token
fix/auth-token-expiry
```

### Commit Messages

```
[type]: [description]

feat: implement POST /auth/login
feat: implement POST /auth/refresh
fix: correct bcrypt compare on login
refactor: move token hashing to hash.util
```

### PR Requirements

- ✅ Linked to issue/task
- ✅ No TypeScript errors
- ✅ 1+ team member review

---

## 7. Testing

| Layer      | Coverage | Location                          |
| ---------- | -------- | --------------------------------- |
| Services   | 80%+     | `tests/auth.service.spec.ts`      |
| Controllers| 70%+     | `tests/auth.controller.spec.ts`   |

### Test Structure

```typescript
describe('AuthService', () => {
  describe('login', () => {
    it('should return accessToken on valid credentials', async () => {
      // Arrange
      const input = { email: 'user@example.com', password: 'password123' };

      // Act
      const result = await service.login(input);

      // Assert
      expect(result.accessToken).toBeDefined();
    });

    it('should throw AUTH_001 on wrong password', async () => {
      await expect(service.login({ email: 'user@example.com', password: 'wrong' }))
        .rejects.toMatchObject({ code: 'AUTH_001' });
    });
  });
});
```

---

## 8. Auth Quick Reference

```typescript
// Zod validation in controller
const body = LoginSchema.safeParse(req.body);
if (!body.success) throw new AppError('SYS_002', 'Validation error', 400);

// Hash refresh token before saving
import crypto from 'crypto';
const tokenHash = crypto.createHash('sha256').update(plainToken).digest('hex');

// Sign JWT
const accessToken = jwt.sign(
  { sub: user.id, roles: user.userRoles.map(ur => ur.role.name) },
  jwtConfig.secret,
  { expiresIn: jwtConfig.expiresIn },
);

// Set httpOnly cookie
res.cookie('refreshToken', plainToken, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/v1/auth/refresh',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

// Clear cookie on logout
res.clearCookie('refreshToken', {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/v1/auth/refresh',
});

// Fetch user profile (auth/me)
const user = await prisma.user.findUnique({
  where: { id: req.user.sub },
  include: { userRoles: { include: { role: true } } },
  omit: { passwordHash: true },
});

// Prisma transaction (if needed)
await prisma.$transaction(async (tx) => {
  await tx.refreshToken.updateMany({ ... });
  await tx.user.update({ ... });
});
```