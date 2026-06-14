# Frontend Project Rules

> **Project**: QR restaurant ordering app. Role-based access for **3 roles**: `admin`, `operator`, `customer`.
> **Current focus**: **Auth / Login** — log in, then **navigate to a screen based on role**.
> Menu, cart, order, payment are **planned later** (see [Roadmap](#9-roadmap)).

## Tech Stack

| Technology | Purpose |
|------------|---------|
| React 19 + Vite | Framework |
| TypeScript (strict) | Language |
| Zustand | Global state (auth now; cart later) |
| TanStack Query | Server state |
| Tailwind CSS | Styling |
| React Hook Form + Zod | Forms |
| React Router v7 | Routing (`import from 'react-router'`) |
| Axios | HTTP client (`withCredentials: true`) |

---

## 1. Feature Structure

```
src/
├── features/
│   └── auth/           # ✅ NOW: login, logout, auth state, role-based navigation
│   # ── planned later ──
│   # ├── menu/         # browse categories & dishes
│   # ├── order/        # create order, queue number, QR ticket, order status
│   # └── admin/        # manage users, menu, orders, reports
├── shared/
│   ├── components/     # Button, Input, Modal
│   ├── hooks/          # useDebounce, useLocalStorage
│   ├── lib/            # axios instance, queryClient
│   └── types/          # ApiResponse, ApiError
├── layouts/           # MainLayout, AuthLayout, AdminLayout
├── routes/
│   ├── index.tsx       # createBrowserRouter
│   ├── routes.ts       # ROUTES constants
│   ├── ProtectedRoute.tsx   # requires authentication
│   └── RoleRoute.tsx        # requires specific role(s) → AUTH_004 equivalent
└── config/             # constants (API_BASE_URL)
```

**Each feature folder:**
```
features/[feature-name]/
├── components/         # Feature-specific components
├── hooks/              # TanStack Query hooks (useLogin, ...)
├── services/           # API calls (auth.service.ts)
├── stores/             # Zustand (auth.store.ts)
├── types/              # feature types
├── pages/              # route-level pages (LoginPage)
├── utils/              # feature helpers (resolveHomeRoute)
├── index.ts            # Barrel exports
└── CONTEXT.md
```

> Use the `@/` path alias (e.g. `@/shared/lib/axios`, `@/features/auth`).

---

## 2. Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Feature folders | kebab-case | `auth/`, `user-profile/` |
| Components | PascalCase | `LoginForm.tsx` |
| Hooks | camelCase + use | `useLogin.ts` |
| Services | .service suffix | `auth.service.ts` |
| Stores | .store suffix | `auth.store.ts` |
| Types | .types suffix | `auth.types.ts` |
| Pages | PascalCase + Page | `LoginPage.tsx` |
| Constants | UPPER_SNAKE_CASE | `API_BASE_URL` |
| Route paths | UPPER_SNAKE_CASE | `ROUTES.ADMIN_DASHBOARD` |

---

## 3. Feature Rules

### Feature Boundaries

| Feature | Status | Owns |
|---------|--------|------|
| auth | ✅ now | login, logout, auth store (user/token/roles), **role-based navigation** |
| menu | ⏳ later | browse categories, dishes, dish detail |
| order | ⏳ later | create order, queue number, QR ticket, order status |
| admin | ⏳ later | manage users, menu, orders, reports |

### Roles → Home screen (after login)

| Role | Home route | Screen |
|------|-----------|--------|
| `admin` | `/admin/dashboard` | manage users, menu, orders, reports |
| `operator` | `/operator/orders` | scan QR, confirm & update orders |
| `customer` | `/menu` | browse menu, place order |

> Priority when a user has multiple roles: `admin` > `operator` > `customer`.
> This mapping lives in `features/auth/utils/resolveHomeRoute.ts` and matches `01-share-docs/API_SPEC.md → Role-Based Routing`.

### Cross-Feature Communication

```tsx
// ✅ DO: Import from barrel file
import { useAuthStore } from '@/features/auth';

// ❌ DON'T: Import internal files
import { LoginForm } from '@/features/auth/components/LoginForm'; // WRONG
```

---

## 4. Code Patterns

### API Calls (Services + TanStack Query)

```tsx
// services/auth.service.ts
import { axiosInstance } from '@/shared/lib/axios';
import type { ApiSuccess } from '@/shared/types/api.types';
import type { LoginInput, LoginData } from '../types/auth.types';

export const authService = {
  login: (body: LoginInput) =>
    axiosInstance.post<ApiSuccess<LoginData>>('/auth/login', body).then(r => r.data.data),
  me: () =>
    axiosInstance.get<ApiSuccess<User>>('/auth/me').then(r => r.data.data),
  logout: () => axiosInstance.post('/auth/logout'),
};

// hooks/useLogin.ts — mutation, not query (login changes state)
export const useLogin = () =>
  useMutation({ mutationFn: authService.login });

// ❌ DON'T: API calls directly in components
useEffect(() => { axios.post('/auth/login')... }, []); // WRONG
```

### State Management

```tsx
// ✅ Local UI state first
const [showPassword, setShowPassword] = useState(false);

// ✅ Server state: TanStack Query (lists, details)
const { data, isLoading } = useQuery(...);

// ✅ Global state: Zustand (auth now; cart later)
const { user, roles, clearAuth } = useAuthStore();

// ❌ DON'T put server list data in Zustand — use TanStack cache
```

### Routing (React Router v7)

```tsx
// routes/routes.ts
export const ROUTES = {
  LOGIN: '/login',
  ADMIN_DASHBOARD: '/admin/dashboard',
  OPERATOR_ORDERS: '/operator/orders',
  MENU: '/menu',
  UNAUTHORIZED: '/unauthorized',
} as const;

// Always import from 'react-router' (NOT 'react-router-dom')
import { useNavigate } from 'react-router';
const navigate = useNavigate();
navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
```

### Form Handling

```tsx
// ✅ React Hook Form + Zod — login form
const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const { register, handleSubmit, formState: { errors } } = useForm({
  resolver: zodResolver(LoginSchema),
});
```

### Authentication & Role-Based Navigation

```tsx
// 1. Auth store (Zustand) — access token in MEMORY, never localStorage
//    refresh token is an httpOnly cookie (set by backend, JS cannot read it)
interface AuthState {
  user: User | null;
  accessToken: string | null;
  roles: string[];
  isAuthenticated: boolean;
  setAuth: (data: LoginData) => void;
  clearAuth: () => void;
}

// 2. On login success → store auth, then navigate by role
const { mutateAsync } = useLogin();
const onSubmit = async (values: LoginInput) => {
  const data = await mutateAsync(values);   // { accessToken, user: { roles, ... } }
  setAuth(data);
  navigate(resolveHomeRoute(data.user.roles), { replace: true });
};

// 3. resolveHomeRoute — single source of truth for role → screen
const ROLE_HOME: Record<string, string> = {
  admin: ROUTES.ADMIN_DASHBOARD,
  operator: ROUTES.OPERATOR_ORDERS,
  customer: ROUTES.MENU,
};
const PRIORITY = ['admin', 'operator', 'customer'];
export const resolveHomeRoute = (roles: string[]) =>
  ROLE_HOME[PRIORITY.find(r => roles.includes(r)) ?? ''] ?? ROUTES.MENU;

// 4. RoleRoute guard — protect screens by role
//    not authenticated → LOGIN ;  wrong role → their own home (or /unauthorized)
const RoleRoute = ({ allow }: { allow: string[] }) => {
  const { isAuthenticated, roles } = useAuthStore();
  if (!isAuthenticated) return <Navigate to={ROUTES.LOGIN} replace />;
  if (!roles.some(r => allow.includes(r))) return <Navigate to={resolveHomeRoute(roles)} replace />;
  return <Outlet />;
};

// 5. Axios interceptor reads token from the auth store (not localStorage),
//    and on 401 calls POST /auth/refresh (cookie-based) once, then retries.
```

---

## 5. Anti-Patterns (DON'T)

| ❌ DON'T | ✅ DO |
|----------|-------|
| Import feature internals | Use barrel exports (index.ts) |
| API calls in components | Use services + hooks |
| `useEffect` for fetching | Use TanStack Query |
| Server data in Zustand | Use TanStack Query cache |
| Hardcode route paths | Use `ROUTES` constants |
| `import from 'react-router-dom'` | `import from 'react-router'` |
| **Store access token in localStorage** | **Access token in memory (Zustand); refresh in httpOnly cookie** |
| Decide role redirect inline in many places | One `resolveHomeRoute()` helper |
| Inline styles | Use Tailwind classes |
| Use `any` type | Strict mode + proper types |

---

## 6. Component Rules

```tsx
// Structure: Imports → Types → Component → Export (max ~200 lines)

import { useForm } from 'react-hook-form';
import { useLogin } from '../hooks/useLogin';

interface Props {
  onSuccess: (roles: string[]) => void;
}

export const LoginForm = ({ onSuccess }: Props) => {
  // hooks → handlers → early returns → JSX
};
```

---

## 7. Git Workflow

```
feature/auth-login
fix/auth-role-redirect
refactor/auth-store
```
```
feat: implement login form + role-based redirect
fix: redirect operator to /operator/orders after login
```
- ✅ One feature/fix per PR
- ✅ Screenshots for UI changes
- ✅ Update CONTEXT.md if logic changes

---

## 8. Testing

| Focus Area | Priority |
|------------|----------|
| Login flow (submit → token stored) | Critical (now) |
| `resolveHomeRoute` (role → route) | Critical (now) |
| RoleRoute guard (allow/deny/redirect) | High (now) |
| Menu / order / payment | Later |

```tsx
// resolveHomeRoute.test.ts
it('redirects admin to dashboard', () => {
  expect(resolveHomeRoute(['admin'])).toBe(ROUTES.ADMIN_DASHBOARD);
});
it('uses priority admin > operator > customer', () => {
  expect(resolveHomeRoute(['customer', 'admin'])).toBe(ROUTES.ADMIN_DASHBOARD);
});
```

---

## 9. Roadmap

| Phase | Scope |
|-------|-------|
| **1 (now)** | Auth: login form, auth store, role-based navigation, route guards for 3 roles |
| 2 | Menu: categories & dishes (customer + admin) |
| 3 | Order: dine-in/takeaway, cart, queue number, QR ticket, operator order processing |
| 4 | Payment: cash, QR bank transfer, MoMo, ZaloPay, VNPay |
