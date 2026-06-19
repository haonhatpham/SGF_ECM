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
- Refresh rotates on every call (`revoked_at` + `replaced_by_id`); access token
  carries the chain root id as `sid`
- Logout revokes the active token resolved from `sid` and returns `204`
- User-Role is N:N via `user_roles` junction table
- ULID `String` ids everywhere (generated in code via `shared/utils/id.util`)

## Files

- `auth.request.ts` - Zod: LoginSchema
- `auth.service.ts` - login, refresh, me, logout
- `auth.controller.ts` - req/res, validation
- `auth.route.ts` - route composition + AUTH_ROUTES
- `auth.constants.ts` - cookie + refresh-token constants
- `index.ts` - public surface (re-exports `authRouter`)

`JwtPayload` ({ sub, roles, sid, iat, exp }) lives in `shared/types/jwt-payload.type.ts`
because the shared `authenticate` middleware consumes it.

Rate limiting is handled globally by `shared/middleware/rateLimit.ts`.
