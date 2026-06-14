import { useMutation } from '@tanstack/react-query';
import { authService } from '../services/auth.service';

// Login changes state → useMutation (not useQuery).
export const useLogin = () => useMutation({ mutationFn: authService.login });
