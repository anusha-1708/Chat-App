import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { usersApi } from '../../api/users.api';
import { authApi } from '../../api/auth.api';
import { disconnectSocket } from '../../api/socket';
import { useAuthStore } from '../../store/auth.store';
import { useChat } from './hooks/useChat';
import UserList from './components/UserList';
import ConversationPanel from './components/ConversationPanel';
import type { ChatUser } from '../../types/chat.types';

export default function ChatPage() {
  const { user, clearAuth } = useAuthStore();
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [receiver, setReceiver] = useState<ChatUser | null>(null);

  const { messages, sendMessage } = useChat(user!.id, receiver?.id ?? null);

  useEffect(() => {
    usersApi.getAll().then(setUsers).catch(() => toast.error('Failed to load users'));
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } finally {
      disconnectSocket();
      clearAuth();
    }
  };

  return (
    <div className="h-screen flex bg-gray-50">
      <UserList
        users={users}
        selectedId={receiver?.id ?? null}
        onSelect={setReceiver}
        onLogout={handleLogout}
        currentUsername={user!.username}
      />
      <ConversationPanel
        receiver={receiver}
        messages={messages}
        currentUserId={user!.id}
        onSend={sendMessage}
      />
    </div>
  );
}
