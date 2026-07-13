import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import Cookies from 'js-cookie';
import type { User } from '../types/auth.types';

export const COOKIE_OPTIONS = { expires: 7, secure: true, sameSite: 'strict' as const };
export const ACCESS_TOKEN_KEY = 'access_token';
export const REFRESH_TOKEN_KEY = 'refresh_token';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  setAccessToken: (token: string) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: !!Cookies.get(ACCESS_TOKEN_KEY),

      setAuth: (user, accessToken, refreshToken) => {
        Cookies.set(ACCESS_TOKEN_KEY, accessToken, COOKIE_OPTIONS);
        Cookies.set(REFRESH_TOKEN_KEY, refreshToken, COOKIE_OPTIONS);
        set({ user, isAuthenticated: true });
      },

      setAccessToken: (token) => {
        Cookies.set(ACCESS_TOKEN_KEY, token, COOKIE_OPTIONS);
      },

      clearAuth: () => {
        Cookies.remove(ACCESS_TOKEN_KEY);
        Cookies.remove(REFRESH_TOKEN_KEY);
        set({ user: null, isAuthenticated: false });
      },
    }),
    {
      name: 'auth-user',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user }),
    },
  ),
);
