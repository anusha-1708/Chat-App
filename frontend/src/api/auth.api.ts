import Cookies from 'js-cookie';
import api from './axios';
import { REFRESH_TOKEN_KEY } from '../store/auth.store';
import type { AuthResponse, LoginPayload, RegisterPayload, RefreshResponse } from '../types/auth.types';

export const authApi = {
  register: (payload: RegisterPayload) =>
    api.post<AuthResponse>('/auth/register', payload).then((r) => r.data),

  login: (payload: LoginPayload) =>
    api.post<AuthResponse>('/auth/login', payload).then((r) => r.data),

  refresh: () => {
    const refreshToken = Cookies.get(REFRESH_TOKEN_KEY);
    return api.post<RefreshResponse>('/auth/refresh', { refreshToken }).then((r) => r.data);
  },

  logout: () => {
    const refreshToken = Cookies.get(REFRESH_TOKEN_KEY);
    return api.post('/auth/logout', { refreshToken }).then((r) => r.data);
  },
};
