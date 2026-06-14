import { describe, it, expect } from 'vitest';
import { resolveHomeRoute } from './resolveHomeRoute';
import { ROUTES } from '@/routes/routes';

describe('resolveHomeRoute', () => {
  it('maps admin → admin dashboard', () => {
    expect(resolveHomeRoute(['admin'])).toBe(ROUTES.ADMIN_DASHBOARD);
  });

  it('maps operator → operator orders', () => {
    expect(resolveHomeRoute(['operator'])).toBe(ROUTES.OPERATOR_ORDERS);
  });

  it('maps customer → menu', () => {
    expect(resolveHomeRoute(['customer'])).toBe(ROUTES.MENU);
  });

  it('applies priority admin > operator > customer', () => {
    expect(resolveHomeRoute(['customer', 'operator', 'admin'])).toBe(ROUTES.ADMIN_DASHBOARD);
    expect(resolveHomeRoute(['customer', 'operator'])).toBe(ROUTES.OPERATOR_ORDERS);
  });

  it('falls back to menu for unknown/empty roles', () => {
    expect(resolveHomeRoute([])).toBe(ROUTES.MENU);
    expect(resolveHomeRoute(['unknown'])).toBe(ROUTES.MENU);
  });
});
