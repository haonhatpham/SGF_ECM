# Frontend Architecture

> **Project**: QR restaurant ordering app — 3 roles (`admin`, `operator`, `customer`).
> **Current phase**: **Auth / Login** → on success, navigate to the screen for the user's role.
> Menu / order / cart / payment are planned for later phases.

## Overview

```mermaid
graph TB
    subgraph React App
        Router[React Router v7]
        Guards[Route Guards<br/>ProtectedRoute + RoleRoute]
        Layouts[Layouts]
        Features[Feature Modules]
        Shared[Shared Components]
    end

    subgraph State
        Zustand[Zustand<br/>Auth now · Cart later]
        TanStack[TanStack Query<br/>Server State]
    end

    subgraph API
        Axios[Axios Client<br/>withCredentials]
        Backend[Express API /api/v1]
    end

    Router --> Guards
    Guards --> Layouts
    Layouts --> Features
    Features --> Shared
    Features --> Zustand
    Features --> TanStack
    TanStack --> Axios
    Axios --> Backend
```

**Architecture**: Feature-based modules (self-contained), `@/` path alias.

### Tech Stack Justification

| Tech | Why |
|------|-----|
| React 19 + Vite | Fast HMR, modern React |
| TypeScript strict | Type safety |
| TanStack Query | Server state, caching, auto-refetch |
| Zustand | Minimal global state (auth now, cart later) |
| React Router v7 | Type-safe routes, `react-router` package |
| React Hook Form + Zod | Forms + validation (login) |
| Tailwind CSS | Utility-first styling, mobile-first |
| Axios | Interceptors for auth + token refresh |

---

## Folder Structure

```
src/
├── main.tsx                    # Entry point
├── App.tsx                     # Providers (QueryClient, RouterProvider)
├── config/
│   └── constants.ts            # API_BASE_URL
├── routes/
│   ├── index.tsx               # createBrowserRouter
│   ├── routes.ts               # ROUTES constants
│   ├── ProtectedRoute.tsx      # requires authentication
│   └── RoleRoute.tsx           # requires specific role(s)
├── shared/
│   ├── components/             # Button, Input, Modal, Spinner
│   ├── hooks/                  # useDebounce, useLocalStorage
│   ├── lib/
│   │   ├── axios.ts            # Axios instance + interceptors
│   │   └── queryClient.ts      # TanStack config
│   └── types/
│       └── api.types.ts        # ApiSuccess, ApiError, ApiResponse
├── layouts/
│   ├── MainLayout.tsx          # customer-facing (menu)
│   ├── AuthLayout.tsx          # login screen
│   └── AdminLayout.tsx         # admin/operator back-office
└── features/
    └── auth/                   # ✅ NOW
    #   ├── menu/   (later)
    #   ├── order/  (later)
    #   └── admin/  (later)
```

---

## Feature Anatomy

### Auth Feature (current)

```
features/auth/
├── components/
│   └── LoginForm.tsx           # RHF + Zod form
├── hooks/
│   └── useLogin.ts             # useMutation → POST /auth/login
├── services/
│   └── auth.service.ts         # login, me, logout, refresh
├── stores/
│   └── auth.store.ts           # user, accessToken, roles, isAuthenticated
├── utils/
│   └── resolveHomeRoute.ts     # roles[] → home route (priority admin>operator>customer)
├── types/
│   └── auth.types.ts           # LoginInput, LoginData, User
├── pages/
│   └── LoginPage.tsx
├── CONTEXT.md
└── index.ts                    # barrel: useAuthStore, useLogin, resolveHomeRoute
```

### Planned features (later phases)

```
features/menu/    → categories, dishes, dish detail        (customer + admin)
features/order/   → dine-in/takeaway, cart, queue/QR ticket, operator processing
features/admin/   → users, menu management, orders, reports
```

> Do **not** scaffold these now. Build them per the [Roadmap in FE-PROJECT-RULES.md](./FE-PROJECT-RULES.md#9-roadmap).

---

## Login Data Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as LoginForm
    participant H as useLogin (mutation)
    participant S as auth.service
    participant A as Axios
    participant API as Backend

    U->>F: Submit email + password
    F->>H: mutateAsync(values)
    H->>S: authService.login(body)
    S->>A: POST /auth/login (withCredentials)
    A->>API: Request
    API-->>A: { accessToken, user{roles} } + Set-Cookie refreshToken (httpOnly)
    A-->>S: data
    S-->>H: LoginData
    H-->>F: success
    F->>F: setAuth(data)  // store token+roles in memory
    F->>U: navigate(resolveHomeRoute(roles), { replace: true })
```

### Role-based redirect

```
login success
    │  resolveHomeRoute(roles)   // priority admin > operator > customer
    ├─ admin    → /admin/dashboard
    ├─ operator → /operator/orders
    └─ customer → /menu
```

---

## Routing (React Router v7)

### Route Constants

```ts
// routes/routes.ts
export const ROUTES = {
  LOGIN: '/login',
  ADMIN_DASHBOARD: '/admin/dashboard',
  OPERATOR_ORDERS: '/operator/orders',
  MENU: '/menu',
  UNAUTHORIZED: '/unauthorized',
} as const;
```

### Route Config

```tsx
// routes/index.tsx
export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [{ path: ROUTES.LOGIN, element: <LoginPage /> }],
  },
  {
    element: <RoleRoute allow={['admin']} />,
    children: [
      { element: <AdminLayout />, children: [
        { path: ROUTES.ADMIN_DASHBOARD, element: <AdminDashboardPage /> },
      ]},
    ],
  },
  {
    element: <RoleRoute allow={['operator', 'admin']} />,
    children: [
      { element: <AdminLayout />, children: [
        { path: ROUTES.OPERATOR_ORDERS, element: <OperatorOrdersPage /> },
      ]},
    ],
  },
  {
    element: <MainLayout />,
    children: [{ path: ROUTES.MENU, element: <MenuPage /> }],
  },
]);
```

### Guards

| Guard | Responsibility |
|-------|----------------|
| `ProtectedRoute` | Authenticated only — else redirect to `LOGIN` |
| `RoleRoute allow={[...]}` | Authenticated **and** has an allowed role — else redirect to the user's own home (`resolveHomeRoute`) |

```tsx
// routes/RoleRoute.tsx
export default function RoleRoute({ allow }: { allow: string[] }) {
  const { isAuthenticated, roles } = useAuthStore();
  if (!isAuthenticated) return <Navigate to={ROUTES.LOGIN} replace />;
  if (!roles.some(r => allow.includes(r))) return <Navigate to={resolveHomeRoute(roles)} replace />;
  return <Outlet />;
}
```

---

## State Management

| State Type | Tool | Example |
|------------|------|---------|
| Auth state | Zustand | user, accessToken, roles, isAuthenticated |
| Server state | TanStack Query | menu, orders (later) |
| Form state | React Hook Form | login form |
| Local UI | useState | show/hide password |
| Cart state | Zustand + persist | **later** |

### Rules
- ✅ Auth → Zustand (cross-feature, read by axios + guards)
- ✅ **Access token in memory** (Zustand), **refresh token in httpOnly cookie** — never localStorage
- ✅ Server lists/details → TanStack Query (never Zustand)

---

## API Layer

```
axios.ts (interceptors: attach token, refresh on 401)
    ↓
auth.service.ts (endpoints)
    ↓
useLogin / useQuery (TanStack hooks)
    ↓
Component.tsx (UI)
```

### Axios + token refresh

```ts
// shared/lib/axios.ts
axiosInstance.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;  // memory, not localStorage
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401 → POST /auth/refresh (uses httpOnly cookie) once, update token, retry.
// On refresh failure → clearAuth() + redirect to LOGIN.
```

### Response shape (from `01-share-docs/API_SPEC.md`)

```ts
// shared/types/api.types.ts
interface ApiSuccess<T> { success: true;  data: T;  message: string }
interface ApiError      { success: false; error: { code: string; message: string; details: object } }
```

---

## Cross-Feature Communication

| Method | Use Case |
|--------|----------|
| Zustand `useAuthStore` | Auth state used by guards, axios, header |
| `resolveHomeRoute()` | Single source of truth: role → home screen |
| Barrel exports (`index.ts`) | Feature public API |
| TanStack cache | Shared server data (later) |

---

## Shared vs Features

| Shared | Features |
|--------|----------|
| Button, Input, Modal, Spinner | LoginForm |
| useDebounce, useLocalStorage | useLogin |
| axios instance, queryClient | auth.service |
| ApiResponse types | LoginData, User types |

### Import Rules

```tsx
// ✅ Features import from shared
import { axiosInstance } from '@/shared/lib/axios';

// ✅ Import other features via barrel
import { useAuthStore } from '@/features/auth';

// ❌ Never import feature internals
import LoginForm from '@/features/auth/components/LoginForm'; // WRONG
```
