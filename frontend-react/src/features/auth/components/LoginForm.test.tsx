import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ROUTES } from '@/routes/routes';

// Mock useNavigate from react-router (keep the rest of the module real)
const navigateSpy = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigateSpy,
}));

// Mock the login mutation so no real network call happens
const mutateAsync = vi.fn();
vi.mock('../hooks/useLogin', () => ({
  useLogin: () => ({ mutateAsync, isPending: false, error: null }),
}));

import { LoginForm } from './LoginForm';

const cases: { role: string; route: string }[] = [
  { role: 'admin', route: ROUTES.ADMIN_DASHBOARD },
  { role: 'operator', route: ROUTES.OPERATOR_ORDERS },
  { role: 'customer', route: ROUTES.MENU },
];

describe('LoginForm — role-based navigation', () => {
  beforeEach(() => {
    navigateSpy.mockClear();
    mutateAsync.mockReset();
  });

  it.each(cases)('navigates $role to $route after login', async ({ role, route }) => {
    mutateAsync.mockResolvedValue({
      accessToken: 'token',
      user: { id: '1', email: `${role}@example.com`, fullName: 'X', roles: [role] },
    });

    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), `${role}@example.com`);
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'Admin123456!');
    await userEvent.click(screen.getByRole('button', { name: /đăng nhập/i }));

    expect(mutateAsync).toHaveBeenCalledWith({
      email: `${role}@example.com`,
      password: 'Admin123456!',
    });
    expect(navigateSpy).toHaveBeenCalledWith(route, { replace: true });
  });
});
