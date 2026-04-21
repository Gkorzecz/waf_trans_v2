import axios from 'axios';
import { useAuthStore } from '@/stores/useAuthStore';

const api = axios.create({
  baseURL: '/',
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const originalRequestUrl = error.config?.url || '';
    if (
      error.response &&
      error.response.status === 401 &&
      !originalRequestUrl.includes('auth/signin')
    ) {
      localStorage.clear();
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export default api;
