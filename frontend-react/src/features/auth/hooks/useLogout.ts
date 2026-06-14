import { useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { ROUTES } from '@/routes/routes';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../stores/auth.store';

// Logout is idempotent on the backend. Clear local auth + go to login
// regardless of the network result (onSettled).
export const useLogout = () => {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  return useMutation({
    mutationFn: authService.logout,
    onSettled: () => {
      clearAuth();
      navigate(ROUTES.LOGIN, { replace: true });
    },
  });
};
