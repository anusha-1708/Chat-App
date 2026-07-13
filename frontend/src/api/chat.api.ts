import api from './axios';
import type { Conversation } from '../types/chat.types';

export const chatApi = {
  getOrCreateDirect: (receiverId: string) =>
    api
      .post<Conversation>('/conversations/direct', { receiverId })
      .then((r) => r.data),
};
