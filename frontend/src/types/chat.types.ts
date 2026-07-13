export interface ChatUser {
  id: string;
  username: string;
  email: string;
}

export interface Message {
  id: string;
  content: string;
  createdAt: string;
  senderId: string;
  conversationId: string;
  sender: { id: string; username: string };
}

export interface Conversation {
  id: string;
  type: 'DIRECT' | 'GROUP';
  name?: string;
  participants: Array<{
    userId: string;
    role: string;
    user: { id: string; username: string; email: string };
  }>;
}
