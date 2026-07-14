export interface ChatUser {
  id: string;
  username: string;
  email: string;
  profileImage?: string | null;
  conversationId?: string | null;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
}

export interface Message {
  id: string;
  content: string;
  createdAt: string;
  senderId: string;
  conversationId: string;
  sender: { id: string; username: string };
}

export interface Participant {
  userId: string;
  role: 'ADMIN' | 'MEMBER' | 'OWNER';
  lastReadMessageId: string | null;
  user: { id: string; username: string; email: string; profileImage?: string | null };
}

export interface ConversationSummary {
  id: string;
  type: 'DIRECT' | 'GROUP';
  name: string | null;
  avatar: string | null;
  participants: Participant[];
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}
