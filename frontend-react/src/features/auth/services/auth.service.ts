import { axiosInstance } from '@/shared/lib/axios';
import { AUTH_ENDPOINTS } from '@/config/constants';
import type { ApiSuccess } from '@/shared/types/api.types';
import type { LoginInput, LoginData, User } from '../types/auth.types';

export const authService = {
  login: (body: LoginInput) =>
    axiosInstance
      .post<ApiSuccess<LoginData>>(AUTH_ENDPOINTS.LOGIN, body)
      .then((r) => r.data.data),

  me: () =>
    axiosInstance.get<ApiSuccess<User>>(AUTH_ENDPOINTS.ME).then((r) => r.data.data),

  logout: () => axiosInstance.post(AUTH_ENDPOINTS.LOGOUT).then((r) => r.data),
};
