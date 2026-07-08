import { io, Socket } from 'socket.io-client';
import Cookies from 'js-cookie';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, COOKIE_OPTIONS, useAuthStore } from '../store/auth.store';
import { authApi } from './auth.api';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (socket?.connected) return socket;

  const token = Cookies.get(ACCESS_TOKEN_KEY);

  socket = io(`${import.meta.env.VITE_SOCKET_URL}/chat`, {
    auth: { token },
    withCredentials: true,
    autoConnect: true,
  });

  socket.on('token_refresh_required', async () => {
    socket?.disconnect();

    try {
      const refreshToken = Cookies.get(REFRESH_TOKEN_KEY);
      if (!refreshToken) {
        useAuthStore.getState().clearAuth();
        return;
      }

      const { accessToken, refreshToken: newRefresh } = await authApi.refresh();
      Cookies.set(ACCESS_TOKEN_KEY, accessToken, COOKIE_OPTIONS);
      Cookies.set(REFRESH_TOKEN_KEY, newRefresh, COOKIE_OPTIONS);
      useAuthStore.getState().setAccessToken(accessToken);

      socket!.auth = { token: accessToken };
      socket!.connect();
    } catch {
      useAuthStore.getState().clearAuth();
    }
  });

  socket.on('auth_error', () => {
    useAuthStore.getState().clearAuth();
  });

  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
