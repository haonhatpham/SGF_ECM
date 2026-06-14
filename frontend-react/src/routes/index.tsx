import { createBrowserRouter, Navigate } from 'react-router';
import MainLayout from '@/layouts/MainLayout';
import AuthLayout from '@/layouts/AuthLayout';
import AdminLayout from '@/layouts/AdminLayout';
import RoleRoute from './RoleRoute';
import { ROUTES } from './routes';
import { ROLES } from '@/config/roles';
import { useAuthStore, resolveHomeRoute, LoginPage } from '@/features/auth';
import AdminDashboardPage from '@/pages/AdminDashboardPage';
import OperatorOrdersPage from '@/pages/OperatorOrdersPage';
import MenuPage from '@/pages/MenuPage';

// Root: send authenticated users to their role home, others to login.
function RootRedirect() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const roles = useAuthStore((s) => s.roles);
  return <Navigate to={isAuthenticated ? resolveHomeRoute(roles) : ROUTES.LOGIN} replace />;
}

export const router = createBrowserRouter([
  { path: '/', element: <RootRedirect /> },

  {
    element: <AuthLayout />,
    children: [{ path: ROUTES.LOGIN, element: <LoginPage /> }],
  },

  // admin only
  {
    element: <RoleRoute allow={[ROLES.ADMIN]} />,
    children: [
      {
        element: <AdminLayout />,
        children: [{ path: ROUTES.ADMIN_DASHBOARD, element: <AdminDashboardPage /> }],
      },
    ],
  },

  // operator (admin may also view)
  {
    element: <RoleRoute allow={[ROLES.OPERATOR, ROLES.ADMIN]} />,
    children: [
      {
        element: <AdminLayout />,
        children: [{ path: ROUTES.OPERATOR_ORDERS, element: <OperatorOrdersPage /> }],
      },
    ],
  },

  // customer-facing menu (any authenticated role may view)
  {
    element: <RoleRoute allow={[ROLES.CUSTOMER, ROLES.OPERATOR, ROLES.ADMIN]} />,
    children: [
      {
        element: <MainLayout />,
        children: [{ path: ROUTES.MENU, element: <MenuPage /> }],
      },
    ],
  },

  { path: '*', element: <RootRedirect /> },
]);
