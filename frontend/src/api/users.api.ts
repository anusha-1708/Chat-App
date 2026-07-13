import api from './axios';
import type { ChatUser } from '../types/chat.types';

export const usersApi = {
  getAll: () => api.get<ChatUser[]>('/users').then((r) => r.data),
};
