import api from './axios';
import type { ConversationSummary, Message } from '../types/chat.types';

export const chatApi = {
  getOrCreateDirect: (targetUserId: string) =>
    api.post<ConversationSummary>('/conversations/direct', { targetUserId }).then((r) => r.data),

  createGroup: (name: string, userIds: string[]) =>
    api.post<ConversationSummary>('/conversations/group', { name, userIds }).then((r) => r.data),

  listConversations: () =>
    api.get<ConversationSummary[]>('/conversations').then((r) => r.data),

  getMessages: (conversationId: string, cursor?: string) =>
    api
      .get<Message[]>(`/conversations/${conversationId}/messages`, {
        params: cursor ? { cursor } : {},
      })
      .then((r) => r.data),

  addMembers: (conversationId: string, userIds: string[]) =>
    api.post(`/conversations/${conversationId}/members`, { userIds }).then((r) => r.data),

  removeMember: (conversationId: string, userId: string) =>
    api.delete(`/conversations/${conversationId}/members/${userId}`).then((r) => r.data),

  renameGroup: (conversationId: string, name: string) =>
    api.patch(`/conversations/${conversationId}/name`, { name }).then((r) => r.data),

  deleteConversation: (conversationId: string) =>
    api.delete(`/conversations/${conversationId}`).then((r) => r.data),
};
