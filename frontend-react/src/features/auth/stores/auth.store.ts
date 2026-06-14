import { create } from 'zustand';
import type { LoginData, User } from '../types/auth.types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  roles: string[];
  isAuthenticated: boolean;
  setAuth: (data: LoginData) => void;
  setAccessToken: (token: string) => void;
  clearAuth: () => void;
}

// Access token lives in memory only (security). Refresh token is an httpOnly
// cookie managed by the backend — JS never reads or stores it.
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  roles: [],
  isAuthenticated: false,
  setAuth: (data) =>
    set({
      user: data.user,
      accessToken: data.accessToken,
      roles: data.user.roles,
      isAuthenticated: true,
    }),
  setAccessToken: (token) => set({ accessToken: token }),
  clearAuth: () =>
    set({ user: null, accessToken: null, roles: [], isAuthenticated: false }),
}));
