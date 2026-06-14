# Auth Feature

## Responsibility

Handles authentication: login, token refresh, user profile, logout.
Owns: `users`, `roles`, `user_roles`, `refresh_tokens`, JWT signing/verify.

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /auth/login | No | Login, receive tokens |
| POST | /auth/refresh | No* | Refresh access token |
| GET | /auth/me | Yes | Get current user profile |
| POST | /auth/logout | Yes | Logout, revoke refresh token |

*reads `refreshToken` from httpOnly cookie

## Key Decisions

- Refresh token stored as SHA-256 hash in `refresh_tokens.token_hash`
- Logout is idempotent and succeeds even if cookie is absent
- User-Role is N:N via `user_roles` junction table
- `is_revoked = true` for soft revoke (never delete tokens)
- BigInt ids serialized as `string` in JSON responses

## Files

- `auth.schema.ts` - Zod: LoginSchema
- `auth.service.ts` - login, refresh, me, logout
- `auth.controller.ts` - req/res, validation
- `auth.router.ts` - route composition
- `types/jwt-payload.type.ts` - { sub, roles, iat, exp }

Rate limiting is handled globally by `shared/middleware/rateLimit.ts`.
