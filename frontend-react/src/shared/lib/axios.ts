import axios from 'axios';
import { API_BASE_URL, AUTH_ENDPOINTS } from '@/config/constants';
// Import the store directly (not the feature barrel) to avoid a circular
// import: barrel → auth.service → axios → barrel.
import { useAuthStore } from '@/features/auth/stores/auth.store';

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor — attach access token from memory (Zustand).
axiosInstance.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — on 401, try a one-time refresh via the httpOnly
// cookie, then retry the original request. Skip auth endpoints to avoid loops.
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    const original = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';
    if (
      !original ||
      original._retry ||
      url.includes(AUTH_ENDPOINTS.LOGIN) ||
      url.includes(AUTH_ENDPOINTS.REFRESH)
    ) {
      return Promise.reject(error);
    }

    original._retry = true;
    try {
      const res = await axios.post<{ data: { accessToken: string } }>(
        `${API_BASE_URL}${AUTH_ENDPOINTS.REFRESH}`,
        {},
        { withCredentials: true },
      );
      const newToken = res.data.data.accessToken;
      useAuthStore.getState().setAccessToken(newToken);
      original.headers = original.headers ?? {};
      original.headers.Authorization = `Bearer ${newToken}`;
      return axiosInstance(original);
    } catch (refreshError) {
      useAuthStore.getState().clearAuth();
      return Promise.reject(refreshError);
    }
  },
);
