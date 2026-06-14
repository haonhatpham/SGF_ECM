import { NavLink, Outlet } from 'react-router';
import { useAuthStore, useLogout } from '@/features/auth';
import { ROUTES } from '@/routes/routes';
import { ROLES } from '@/config/roles';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  /** roles allowed to see this item */
  allow: string[];
}

const NAV_ITEMS: NavItem[] = [
  { to: ROUTES.ADMIN_DASHBOARD, label: 'Dashboard', icon: '▦', allow: [ROLES.ADMIN] },
  { to: ROUTES.OPERATOR_ORDERS, label: 'Đơn hàng', icon: '🧾', allow: [ROLES.ADMIN, ROLES.OPERATOR] },
  { to: ROUTES.MENU, label: 'Thực đơn', icon: '🍽️', allow: [ROLES.ADMIN, ROLES.OPERATOR] },
];

// Back-office shell for admin & operator. The sidebar adapts to the user's roles.
export default function AdminLayout() {
  const user = useAuthStore((s) => s.user);
  const roles = useAuthStore((s) => s.roles);
  const { mutate: logout, isPending } = useLogout();

  const items = NAV_ITEMS.filter((i) => i.allow.some((r) => roles.includes(r)));
  const isAdmin = roles.includes(ROLES.ADMIN);

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="flex w-60 flex-col bg-white shadow-sm">
        <div className="flex h-16 items-center gap-2 border-b border-gray-100 px-6">
          <span className="text-xl">🍔</span>
          <span className="font-bold text-gray-900">Restaurant ECM</span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`
              }
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-gray-100 p-3">
          <button
            onClick={() => logout()}
            disabled={isPending}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            <span className="text-base">⏻</span>
            {isPending ? 'Đang đăng xuất...' : 'Đăng xuất'}
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6">
          <span className="text-sm font-medium text-gray-400">
            {isAdmin ? 'Khu vực quản trị' : 'Khu vực vận hành'}
          </span>
          <div className="flex items-center gap-3">
            <span className="relative text-gray-400">🔔</span>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                {user?.fullName?.charAt(0)?.toUpperCase() ?? 'U'}
              </div>
              <div className="leading-tight">
                <p className="text-sm font-medium text-gray-900">{user?.fullName}</p>
                <p className="text-xs capitalize text-gray-400">{roles.join(', ')}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
