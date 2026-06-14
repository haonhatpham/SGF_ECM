import { ROUTES } from '@/routes/routes';
import { ROLES, ROLE_PRIORITY } from '@/config/roles';

// Single source of truth: role → home screen.
// Matches 01-share-docs/API_SPEC.md → Role-Based Routing.
const ROLE_HOME: Record<string, string> = {
  [ROLES.ADMIN]: ROUTES.ADMIN_DASHBOARD,
  [ROLES.OPERATOR]: ROUTES.OPERATOR_ORDERS,
  [ROLES.CUSTOMER]: ROUTES.MENU,
};

export function resolveHomeRoute(roles: string[]): string {
  const role = ROLE_PRIORITY.find((r) => roles.includes(r));
  return role ? ROLE_HOME[role] : ROUTES.MENU;
}
