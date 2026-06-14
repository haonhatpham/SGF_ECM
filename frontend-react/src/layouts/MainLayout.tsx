import { Outlet } from 'react-router';
import { useAuthStore, useLogout } from '@/features/auth';

// Customer-facing shell (menu / ordering).
export default function MainLayout() {
  const user = useAuthStore((s) => s.user);
  const { mutate: logout, isPending } = useLogout();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">🍔</span>
          <span className="font-bold text-gray-900">Restaurant ECM</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {user && <span className="text-gray-500">Xin chào, {user.fullName}</span>}
          <button
            onClick={() => logout()}
            disabled={isPending}
            className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            {isPending ? '...' : 'Đăng xuất'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
