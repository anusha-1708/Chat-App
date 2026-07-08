export interface ChatUser {
  id: string;
  username: string;
  email: string;
}

export interface Message {
  id: string;
  content: string;
  status: 'SENT' | 'DELIVERED' | 'READ';
  createdAt: string;
  senderId: string;
  receiverId: string;
}
