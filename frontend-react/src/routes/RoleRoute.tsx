import { Navigate, Outlet } from 'react-router';
import { ROUTES } from './routes';
import { useAuthStore, resolveHomeRoute } from '@/features/auth';

interface Props {
  allow: string[];
}

// Guard by role. Not authenticated → login. Authenticated but wrong role →
// redirect to the user's own home screen (never a blank/forbidden page).
export default function RoleRoute({ allow }: Props) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const roles = useAuthStore((s) => s.roles);

  if (!isAuthenticated) return <Navigate to={ROUTES.LOGIN} replace />;
  if (!roles.some((r) => allow.includes(r))) {
    return <Navigate to={resolveHomeRoute(roles)} replace />;
  }
  return <Outlet />;
}
