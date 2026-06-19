# CLAUDE.md

> Operating guide for Claude Code (and humans) in this repository.
> Read this fully before writing any code. The conventions here are **mandatory**, not suggestions.

Last checked against code: 2026-06-17.

---

## Source of Truth

This project has these reference documents. Each owns a specific concern — do not duplicate content across them. When editing one, check the others for consistency.

| Document | Owns |
| --- | --- |
| **`CLAUDE.md`** (this file) | AI coding rules, architecture, scope decisions, naming, module structure, do/don't |
| **`DATABASE.md`** | Database schema, entity fields, relations, ERD, seed data, transaction rules, migrations |
| **`API_SPEC.md`** | REST endpoints, request/response shapes, auth API behavior, error codes, payload format |
| **`BE-ARCHITECTURE.md`** | Current backend structure and request flow |
| **`BE-PROJECT-RULES.md`** | Coding rules for new backend work |
| **`QUEUE_DISPLAY_ADDITIONS.md`** | Deferred queue-display design notes |

When documents conflict, **`CLAUDE.md` wins** on architecture and coding rules. `DATABASE.md` is authoritative for schema details. `API_SPEC.md` is authoritative for endpoint contracts.

If docs and code disagree, update the docs or the code in the same change. Do not leave future design text written as if it is already implemented.

---

## 1. Project Overview

A **self-order kiosk web application** for a Japanese store, built first for a festival event and intended to keep running afterward.

**Web first, mobile later.** We build web now for easier maintenance; the architecture should not block a future mobile client, but we do **not** add mobile-specific abstractions yet.

### Operational flow (what the product actually does)

1. **Customer ordering** — On a touch device (kiosk screen or tablet) the customer picks items, quantity, and customizations (options), and chooses dining type (in-store `内` / takeout `外`) and party size.
2. **Order creation** — On "complete order" the backend records the order, **deducts inventory automatically**, assigns a **queue number**, and generates **one unique QR token** for that order. The QR encodes order identity + status lookup info (order id/token, status, queue/table number, sequence). What goes *on the printed slip* vs *inside the QR* is a presentation detail — the source of truth is always the server.
3. **Receipt printing** — A bill printer prints a slip containing the QR for the customer to hold.
4. **Pickup / payment** — Customer scans the QR to **check order status**, or brings the slip to a counter. **Payment mechanism is NOT decided yet** (QR-pay vs counter-scan). Leave a clean seam (`paymentStatus`, a payment hook) but **do not implement payment logic now.**

The three reference images are from a *previous mobile project* (queue display → in-store/takeout selection → party-size input → issue ticket `発券する`). Use them only as **domain/UX reference**, not as a spec to copy 1:1.

---

## Current Implementation Status

This section describes what exists in the backend today. Later sections may describe target conventions; do not present roadmap items as implemented until code and docs move together.

Current backend scope:

- Express API mounted under `/api/v1`.
- PostgreSQL through Prisma.
- Two features implemented: **auth** and **queue**.
- Both live under `src/modules/<module>` (target module layout). `src/features` has been removed.
- **ULID string primary keys** across all tables, generated in code via `shared/utils/id.util`.
- JWT access tokens carrying `{ sub, roles, sid }`.
- Refresh tokens stored as SHA-256 hashes, **rotated on every refresh** (`revokedAt` + `replacedById`). Logout revokes the active token in the rotation chain via `sid`; reusing a revoked token revokes the chain's active token.
- **Permission-based authorization**: `requirePermission('<resource>:<action>')` resolves the union of the caller's role permissions. Queue routes use `queue:read/create/call`.
- Target response protocol: success via `serialize()` → `{ data }` / `{ data, pagination }`; errors → `{ error: { status, code, message, details? } }`; JSON 404 → `SYS_004`.
- Queue: customer ticket issue (transactional), operator call-next (atomic claim), shared display.

Not implemented yet:

- User management endpoints.
- Menu/order/inventory APIs.
- Kiosk device flow.
- Payment.

---

## 2. Tech Stack

**Backend**
- Node.js + **Express** (REST)
- **PostgreSQL**
- **Prisma** as the data layer
- **JWT** for auth — short-lived **access token** + opaque **refresh token** stored as a hash in DB
- DB IDs are **ULID `String`** values, generated in code (`shared/utils/id.util`)
- **Zod** for request validation (recommended; pick one validator and stay consistent)

**Frontend**
- **React + TypeScript (strict mode)**
- **Vite**
- **Zustand** for client state (**not Redux** — this is a small/medium project)
- **React Router** for routing
- **TanStack Query (React Query)** for server state / polling (recommended — good fit for kiosk status polling)
- HTTP via `fetch` or a thin Axios wrapper (pick one)
- Styling: keep it simple (Tailwind recommended, but not required)

> Keep the dependency list lean. Do not introduce heavy frameworks (NestJS, Redux Toolkit, CQRS buses, etc.) "just in case." This is a small/medium project.

---

## 3. Non-Negotiable Project Decisions (deltas from the base conventions)

These override anything in the architecture/naming/model convention docs that conflicts:

| Topic | Decision |
| --- | --- |
| **Repository layer** | ❌ **Not used.** We use Prisma directly inside services. Anywhere the convention docs mention a `repository` layer or `*.repository.ts`, **skip it**. |
| **IDs** | **ULID `String` IDs** across all tables, generated in code (`shared/utils/id.util`). No `BigInt`. |
| **Roles** | Exactly three: `admin` (store owner), `operator` (staff), `customer`. Stored in a **seeded `Role` table** (one row per role), not just a string column. |
| **Permissions** | Permission rows are seeded and linked to roles via `RolePermission`, using `<resource>:<action>` names such as `menu:read` and `menu:write`. Routes are guarded by **`requirePermission`**. The seeded namespace includes `inventory:*`, `queue:*`, and `order:transition`. |
| **Refresh tokens** | Login issues an access token **and** a refresh token. The refresh token is **hashed** in a `RefreshToken` table and **rotated on every refresh** (`revokedAt` / `replacedById`). The access token carries the chain root id as `sid`. |
| **State mgmt (FE)** | **Zustand**, not Redux. |
| **ObjectLookup** | ✅ **Use it.** FE needs dropdowns (role, category, product, option, order status). |
| **ObjectReference** | ❌ **Not used now.** DB uses normal relations + direct joins. Revisit only if modules truly need to decouple later. |
| **Module facade files** | ❌ No mandatory `*.facade.ts`. A module's public surface = whatever its `index.ts` re-exports. (See §6.) |
| **DB schema** | ✅ Normal relational design. Foreign keys and joins **across modules are allowed**. We are **not** enforcing cross-module data isolation. |
| **Payment** | Leave a seam only. **Do not build payment now.** |
| **Scope discipline** | Prefer the simplest design that works. Don't over-engineer. |

---

## 4. Target Repository Layout

The following is the layout. Implemented modules (`auth`, `queue`) live under `src/modules/<module>`.

```text
.
├── CLAUDE.md
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── src/
│       ├── core/             # Contracts, interfaces, DI tokens, type abstractions (NO implementations)
│       ├── shared/           # Stateless utilities, constants, validation helpers, paging, ObjectLookup type
│       ├── infrastructure/   # Cross-cutting implementations: prisma client, jwt, qr, printer adapter
│       ├── modules/          # Business capabilities (see §6)
│       ├── app.ts            # Express app wiring
│       └── main.ts           # Server bootstrap
└── frontend/
    └── src/
        ├── app/              # Router, providers, app shell
        ├── pages/            # Route-level screens
        ├── features/         # Feature slices (order, menu, queue, auth) — components + hooks + store
        ├── shared/           # UI primitives, api client, utils, types
        └── stores/           # Zustand stores (if not colocated in features)
```

The `core` / `shared` / `infrastructure` / `modules` split follows the base architecture doc, **minus the repository layer**.

- **core** = *what* the system needs (contracts, tokens, interfaces). Zero implementations. Never depends on `modules` or `infrastructure`.
- **shared** = reusable stateless tech utilities (paging, constants, validation helpers, `ObjectLookup`). No business logic, no DI.
- **infrastructure** = *how* contracts are fulfilled (Prisma client singleton, JWT signer, QR generator, printer adapter).
- **modules** = the actual features.

Allowed dependency directions: `module → core`, `module → shared`, `infrastructure → core`, `infrastructure → shared`. Forbidden: `core → infrastructure`, `core → modules`.

---

## 5. Backend Architecture

We use **adaptive complexity**, but for this project **default everything to the simplified 3-layer style minus repository**:

```text
API layer  →  Service layer  →  Prisma (via shared client)
```

- **API layer** (`api/`): controllers, route definitions, request/response models, validation, auth guards. **Zero business logic.**
- **Service layer** (`services/`): all business logic, workflow orchestration, transactions, and **direct Prisma access**.
- **No repository layer.** Services hold the Prisma calls.

Only reach for a richer layout (application/domain/use-cases) if a module becomes genuinely complex (the `order` module is the only realistic candidate). Until then, **stay simple**.

The Prisma client is a single shared instance from `infrastructure/prisma/prisma.service.ts`. Do not instantiate `new PrismaClient()` anywhere else.

---

## 6. Module Structure & Public Entry Points

Each business capability is a module under `modules/`. Planned modules:

```text
modules/
├── auth/        # login, JWT, role checks, (later) kiosk device flow
├── user/        # user management (admin-facing)
├── menu/        # categories, items, option groups, options  (API base: /api/v1/menu)
├── inventory/   # stock ownership + deduction
├── order/       # order creation, items, queue number, status, QR
└── queue/       # ticket issue, queue display, operator call-next flow
```

### Internal layout of a module (simplified, no repository)

```text
modules/menu/
├── api/             # *.controller.ts, *.route.ts, *.request.ts, *.response.ts, guards
├── services/        # *.service.ts  (business logic + Prisma)
├── menu.dto.ts      # public DTOs / read models exposed to other modules & FE contracts
├── menu.types.ts    # internal types/enums (as const)
└── index.ts         # PUBLIC ENTRY POINT (barrel) — the module's only public surface
```

### Public entry point rule (how the pasted "Root Entry Point" rule is applied here)

We **keep module encapsulation** via a public `index.ts`, but we do **not** require a separate `*.facade.ts` file.

- A module's **public surface = whatever `index.ts` re-exports** (typically its public service + public DTOs/types).
- Cross-module code imports **only** from the module root alias.

```typescript
// ✅ ALLOWED — root alias only
import { InventoryService } from '@/modules/inventory';
import { MenuService, ProductSummary } from '@/modules/menu';
```

```typescript
// ❌ STRICTLY FORBIDDEN — deep / private imports (encapsulation breach)
import { InventoryService } from '@/modules/inventory/services/inventory.service';
import { ProductSummary } from '@/modules/menu/menu.dto';        // deep, even if "public"
import { OrderRecord }   from '@/modules/order/order.types';     // private internal
```

**Why:** internal folders stay invisible and refactorable; auto-complete from `@/modules/<name>` shows exactly the allowed API; future microservice extraction = rewrite a single `index.ts`.

> Note: This is a **code-import** boundary. At the **database** level we still use normal foreign keys and joins across modules (see §3). We are intentionally not enforcing ObjectReference-style data isolation.

Configure the `@/` and `@/modules/*` path aliases in `tsconfig.json` (and Vite for FE).

---

## 7. Naming Conventions

### Files
`<name>.<architectural_type>.ts` — e.g. `order.controller.ts`, `order.service.ts`, `create-order.command.ts`, `order.dto.ts`.

DTO/payload models live grouped in `<domain>.dto.ts`. Reserve `.payload.ts` only for event/queue/integration contracts.

Recognized file types: `controller`, `service`, `mapper`, `adapter`, `guard`/`interceptor`/`pipe`, `command`/`query`, `request`/`response`, `dto`, `payload`, `utils`. **No `repository`** (we don't use it).

### Casing
- **Classes / Interfaces / Types:** PascalCase. **Never** prefix interfaces with `I` (`OrderService`, not `IOrderService`).
- **Variables / functions:** camelCase. Treat acronyms as words: `userId`, `qrToken`, `apiClient`, `jwt`.
- **Constants:** UPPER_SNAKE_CASE (`DEFAULT_PAGE_SIZE`, `MAX_PARTY_SIZE`).

### Enums → use `as const`, not native `enum`
Object name + keys = PascalCase; values = lowercase **single** words.

```typescript
export const OrderStatus = {
  Pending: 'pending',
  Preparing: 'preparing',
  Ready: 'ready',
  Called: 'called',
  Completed: 'completed',
  Cancelled: 'cancelled',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const DiningType = { InStore: 'instore', Takeout: 'takeout' } as const;
export type DiningType = (typeof DiningType)[keyof typeof DiningType];

export const TicketStatus = {
  Waiting: 'waiting',
  Called: 'called',
  Ordered: 'ordered',
  Completed: 'completed',
  Expired: 'expired',
  Cancelled: 'cancelled',
} as const;
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

export const Role = { Admin: 'admin', Operator: 'operator', Customer: 'customer' } as const;
export type Role = (typeof Role)[keyof typeof Role];

// Target permission namespace. Format: `<resource>:<action>`.
export const Permission = {
  UserRead: 'user:read',
  UserWrite: 'user:write',
  UserDelete: 'user:delete',

  MenuRead: 'menu:read',
  MenuWrite: 'menu:write',
  MenuDelete: 'menu:delete',

  InventoryRead: 'inventory:read',
  InventoryWrite: 'inventory:write',

  QueueRead: 'queue:read',
  QueueCreate: 'queue:create',
  QueueCall: 'queue:call',

  OrderRead: 'order:read',
  OrderWrite: 'order:write',
  OrderDelete: 'order:delete',
  OrderTransition: 'order:transition',

  ReportRead: 'report:read',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];
```

> The `Role` and `Permission` `as const` objects define the target permission namespace. The current seed may lag behind future module permissions; when a route guard or module uses a permission, update `prisma/seed.ts`, `API_SPEC.md`, and code in the same change. Do not use dotted or `manage` names like `menu.manage` or `order.transition`.

Avoid multi-word values like `'in_store'`. Use `'instore'` / `'takeout'`.

### Properties & variables
- No parent-name redundancy: `user.id`, `product.price` (not `user.userId`, `product.productPrice`).
- Foreign keys: `<entity>Id` → `order.customerId`, `orderItem.menuItemId`.
- Collections: plural nouns, no `List`/`Data` suffix → `orders`, `menuItems`, `pendingOrders`.
- Booleans: prefix `is`/`has`/`can`/`should` → `isAvailable`, `hasPaid`, `canCancel`.

### Allowed abbreviations
`id, url, uri, api, dto, jwt, otp, csv, pdf, json, uuid, ulid, ip, db, qr`. Spell out business words fully (`quantity` not `qty`, `customer` not `cust`).

### Forbidden names
`helper`, `manager`, `common`, `base`, `data`, `info`, `object`, `container`. Names must communicate an exact architectural responsibility.

---

## 8. Model Conventions

### Model suffixes
- **Domain models** = pure business names, no `Entity`/`Aggregate`/`Vo` suffix → `Order`, `MenuItem`, `User`.
- **`Record`** = persistence shape (Prisma row) → `OrderRecord`. Don't leak `Record` types to the API/FE.
- **`Request` / `Response`** = HTTP boundary → `CreateOrderRequest`, `OrderResponse`.
- **`Command` / `Query`** = app-level write/read intent → `CreateOrderCommand`, `SearchOrdersQuery`.
- **`Summary`** = list/grid rows (lightweight, no heavy fields/arrays) → `OrderSummary`, `ProductSummary`.
- **`Detail`** = full detail view (heavy payload allowed) → `OrderDetail`, `ProductDetail`.
- **`Lookup`** = dropdown items, must follow `ObjectLookup` (id + label only).
- Analytical models (if ever needed): `OrderStatistics`, `RevenueReport` — **never** append `Dto`.

### Adaptive complexity (avoid over-engineering)
- **Tier 1 — simple CRUD** (e.g. `Category`, `Option`): skip `Summary`/`Detail`; use one unified `*Response` for both list and detail.
- **Tier 2 — micro CRUD** / internal admin params: keep only `Request` + `Response`.
- Use full `Summary`/`Detail`/`Lookup` only where it earns its keep (likely `menu` items and `order`).

### `ObjectLookup` (USE THIS)
Put the generic contract in `shared`:

```typescript
// shared/types/lookup.type.ts
export interface ObjectLookup<T = string> {
  id: T;
  label: string;
}
```

Expose lookup endpoints for every FE dropdown. See `API_SPEC.md` §6 for the full list of lookup routes.

### `ObjectReference` — DO NOT IMPLEMENT (this project)
We use direct relations/joins. Skip any instruction that mandates `ObjectReference`.

---

## 9. Database & Prisma

> **For schema details, entity fields, relations, ERD, seed data, and transaction rules, follow `DATABASE.md`.**

Key rules that affect how you write code:

- One PostgreSQL DB, one `schema.prisma`.
- **No repository layer** — Prisma client used directly in services via the shared singleton.
- **Primary keys are ULID `String`** values, generated in code via `shared/utils/id.util` (`generateId()`).
- See `DATABASE.md` and `API_SPEC.md` for the ULID design. Do not reintroduce `BigInt`/autoincrement IDs.

- **Money as integer** — yen, no decimals, no currency object. Applies to `price`, `priceDelta`, `unitPrice`, `lineTotal`, `totalAmount`.
- Use **transactions** (`prisma.$transaction`) for multi-step writes that must be atomic — especially **order creation + inventory deduction** (see `DATABASE.md` Transactions).
- **Snapshot item/option name + price** onto `OrderItem`/`OrderItemOption` at order time so historical orders stay correct if the menu changes later.
- Normal relational FKs and joins across modules are fine.
- Migrations via `prisma migrate dev`. Seed via `prisma/seed.ts` (see `DATABASE.md` Migrations & Seed).

---

## 10. Auth Strategy

> **For endpoint contracts, request/response shapes, refresh token cookie details, and error codes, follow `API_SPEC.md` §2, §6.1, §7.**

### Core principles

- **Access token (JWT):** short-lived, payload `{ sub, roles, sid }` where `sid` is the rotation-chain root refresh-token id.
- **Authorization:** `authenticate` verifies bearer tokens; `requirePermission('<resource>:<action>')` resolves the union of the caller's role permissions and is the route guard. Seed a permission (and its role mappings) in the same change as the route that uses it.
- **Refresh token:** opaque value issued at login; only its **hash** is stored (`RefreshToken.tokenHash`). Refresh **rotates** on every call (`revokedAt` + `replacedById`), preserving the root `sid`; reusing a revoked token revokes the chain's active token.
- **Password hashing** with `argon2` or `bcrypt` (bcrypt today).
- **No public registration.** Users are provisioned by an `admin` and by `prisma/seed.ts`.

### Kiosk device flow — deferred

Do **not** build device/session machinery until the core auth, menu, order, and operator queue flows are stable and real devices are being prepared. The order endpoints work with a normal logged-in `customer` so the flow is fully testable now. See `API_SPEC.md` §6.1 for the deferred kiosk endpoints.

---

## 11. API Conventions

> **For the full specification — endpoints, payloads, pagination params, sorting, filtering, error codes, and response examples — follow `API_SPEC.md`.**

Core rules that affect how you write code:

- REST lives under `/api/v1`. Use `API_PREFIX` rather than hard-coding a competing base path.
- **Response envelope target:** **no `success` boolean flag anywhere.** Every success body is wrapped via the shared `serialize()` helper: single item / lookup → `{ data }`; paginated collection → `{ data, pagination: { page, limit, total, totalPages } }`.
- **Error response rule:** errors are wrapped under `error`; never return a flat `{ status, code, message, details }` body.

```json
{
  "error": {
    "status": 400,
    "code": "SYS_002",
    "message": "Validation failed",
    "details": {}
  }
}
```

- Errors → proper HTTP status codes + a consistent error body via a central error-handling middleware. Don't fake success.
- Validate every incoming request (Zod) in the API layer; controllers stay logic-free.
- Lookup endpoints return `ObjectLookup[]` (see §8).
- Paging helpers live in `shared/paging`.
- **No `/admin/...` path prefix.** Admin-only actions live on normal resource paths, guarded per-route by the permission guard.
- **Client-sent prices/totals are never trusted.** The server re-fetches and computes everything.

---

## 12. Order Flow (high-level)

> **For the full endpoint contract, request/response examples, idempotency strategy, race-condition guard, and error codes, follow `API_SPEC.md` §7 (POST /api/v1/orders). For the transactional steps, follow `DATABASE.md` Transactions.**

What the code must guarantee:

- `POST /api/v1/orders` wraps everything in a **single `prisma.$transaction`**: validate → re-fetch prices → check options against min/max → **deduct inventory atomically** → compute totals → snapshot names/prices → assign queue number → generate QR token → persist.
- If any item is out of stock, the **entire transaction rolls back**.
- Stock deduction must use an **atomic conditional update** (check-and-decrement in one write), never a read-then-write pattern.
- Status transitions (`pending → preparing → ready → called → completed`, plus `→ cancelled` from any active state) are enforced in the order service.
- Public status lookup by QR token returns minimal data (queue number + status only).

---

## 13. Frontend Conventions

- **TypeScript strict** everywhere (see §14). No `any`.
- **Zustand** for client/UI state (cart, current order draft). Keep stores small and feature-scoped.
- **React Query** for server data + polling the queue/status display.
- Feature-sliced structure under `src/features/` (e.g. `features/order`, `features/menu`, `features/queue`, `features/auth`); shared primitives under `src/shared/`.
- One typed API client in `shared/api/`; FE types mirror BE `Summary`/`Detail`/`Lookup`/`Response` contracts.
- Kiosk screens (mirroring the reference UX): customer-session login when needed, queue display (logged-in customer, polls `GET /api/v1/queue/display`), dining-type select (`内/外`), party-size input, menu + cart, confirm → QR/print. Keep components dumb; logic in hooks/stores/services.
- Same naming rules as backend (PascalCase components/types, camelCase vars, `as const` enums, no `I` prefix, no forbidden names).

---

## 14. TypeScript Strict Rules

`tsconfig.json` (both FE & BE) must include:

```jsonc
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "exactOptionalPropertyTypes": true
  }
}
```

- No `any`. Use `unknown` + narrowing when a type is genuinely unknown.
- No non-null `!` assertions as a shortcut around real null checks.
- Prefer explicit return types on exported functions.
- Derive types from `as const` objects rather than declaring native `enum`.

---

## 15. Environment Rules

`src/config/env.ts` validates backend environment variables at startup. Keep every new backend env var in that schema.

Important current vars:

- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `JWT_REFRESH_EXPIRES_IN`
- `PORT`
- `NODE_ENV`
- `CORS_ORIGIN`
- `RATE_LIMIT_WINDOW_MS`
- `RATE_LIMIT_MAX_REQUESTS`

`JWT_REFRESH_EXPIRES_IN` is parsed but not used by the current refresh duration; `REFRESH_TOKEN_EXPIRES_MS` is hard-coded to seven days.

---

## 16. Testing And Verification

Run backend verification from `backend/`:

```bash
npx tsc --noEmit --incremental false
npm test -- --runInBand
npx eslint "src/**/*.ts"
```

All three pass as of 2026-06-18 (5 suites, 38 tests). `@eslint/js` and `globals`
are declared in `package.json`; spec files relax the type-checked `no-unsafe-*`
rules.

---

## 17. Roadmap / Phases

1. **Phase 0 — Current scaffold:** Express + Prisma + Postgres, env validation, error middleware, auth seed data, roles, permissions, role→permission mappings, and one user per role.
2. **Phase 1 — Auth hardening:** align response envelopes, add refresh-token rotation, fix logout semantics if production auth is needed, add `requirePermission`, then add `roles/lookup` + `permissions/lookup`. Test admin/operator/customer.
3. **Phase 2 — Menu:** categories/items/options CRUD (admin) + read + lookups.
4. **Phase 3 — Order flow:** create order (transactional + inventory deduction) + QR + status lookup, tested via `customer` role.
5. **Phase 4 — Operator queue:** authenticated queue display, operator call-next action, status transitions, queue/display screen. Queue calls are strictly increasing by `queueNumber` within the current `queueDate`; no manual out-of-order call and no call-again flow.
6. **Phase 5 — Kiosk device flow:** device activation + auto session init. **Do not build until Phases 0–4 are stable.**
7. **Later:** payment (mechanism TBD), mobile client, analytics.

Do not jump ahead to Phase 5/payment before earlier phases are stable.

---

## 18. Do / Don't Quick Reference

**Do**
- Use ULID `String` IDs consistently, generated in code (`generateId()`).
- Put business logic + Prisma in services; keep controllers thin.
- Import other modules only via `@/modules/<name>`.
- Keep REST endpoints under `/api/v1`.
- Envelope every success body via `serialize()` once the response-protocol migration is being implemented. Single item / lookup → `{ data }`; paginated → `{ data, pagination }`. No `success` flag in the target protocol.
- Wrap every error body under `{ error: { status, code, message, details } }`.
- Use `ObjectLookup` for dropdown endpoints.
- Wrap order-create + inventory-deduct in one transaction.
- Snapshot prices/names onto order lines.
- Issue an access token + refresh token; store only the refresh token's **hash**.
- Guard protected routes with `requirePermission('<resource>:<action>')`.
- Keep it small and simple.

**Don't**
- ❌ Create any repository layer / `*.repository.ts`.
- ❌ Use `ObjectReference` (this project).
- ❌ Require `*.facade.ts` files.
- ❌ Deep/private imports across modules (`@/modules/x/services/...`, `@/modules/x/public/...`).
- ❌ Use Redux, native `enum`, `I`-prefixed interfaces, or forbidden names (`helper`, `manager`, `common`, `base`, `data`, `info`, ...).
- ❌ Add a `success` boolean flag to any response body. HTTP status is the only success/failure discriminator.
- ❌ Return flat error bodies like `{ status, code, message }`; errors must be wrapped under `error`.
- ❌ Use dotted or `manage` permission names like `menu.manage` or `order.transition`; use `menu:read`, `menu:write`, `order:transition`.
- ❌ Trust client-sent prices/totals.
- ❌ Build payment logic now (seam only).
- ❌ Over-engineer for "future scale" beyond the seams already described.
