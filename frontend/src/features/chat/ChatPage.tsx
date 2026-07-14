import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { usersApi } from "../../api/users.api";
import { chatApi } from "../../api/chat.api";
import { authApi } from "../../api/auth.api";
import { disconnectSocket } from "../../api/socket";
import { useAuthStore } from "../../store/auth.store";
import { useChat } from "./hooks/useChat";
import UserList from "./components/UserList";
import ConversationPanel from "./components/ConversationPanel";
import type { ConversationSummary, ChatUser } from "../../types/chat.types";
import { getSocket } from "../../api/socket";
export default function ChatPage() {
  const { user, clearAuth } = useAuthStore();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [allUsers, setAllUsers] = useState<ChatUser[]>([]);
  const [selected, setSelected] = useState<ConversationSummary | null>(null);
  const { messages, sendMessage } = useChat(user!.id, selected?.id ?? null);

  const loadConversations = useCallback(async () => {
    try {
      const convs = await chatApi.listConversations();
      setConversations(convs);
    } catch {
      toast.error("Failed to load conversations");
    }
  }, []);

  useEffect(() => {
    loadConversations();
    usersApi
      .getAll()
      .then(setAllUsers)
      .catch(() => toast.error("Failed to load users"));
  }, [loadConversations]);

  useEffect(() => {
    const socket = getSocket();

    socket.on(
      "user_status_changed",
      (data: {
        userId: string;
        isOnline: boolean;
        lastSeenAt: string | null;
      }) => {
        setAllUsers((prevUsers) =>
          prevUsers.map((u) =>
            u.id === data.userId
              ? { ...u, isOnline: data.isOnline, lastSeenAt: data.lastSeenAt }
              : u,
          ),
        );
      },
    );

    return () => {
      socket.off("user_status_changed");
    };
  }, []);
  const handleSelectConversation = (conv: ConversationSummary) => {
    setSelected(conv);
  };

  const handleSelectUser = async (targetUserId: string) => {
    try {
      const conv = await chatApi.getOrCreateDirect(targetUserId);
      setSelected(conv);
      loadConversations();
    } catch {
      toast.error("Failed to open conversation");
    }
  };

  const handleCreateGroup = async (name: string, userIds: string[]) => {
    try {
      const conv = await chatApi.createGroup(name, userIds);
      setSelected(conv);
      loadConversations();
    } catch {
      toast.error("Failed to create group");
    }
  };

  const handleRename = async (conversationId: string, name: string) => {
    try {
      await chatApi.renameGroup(conversationId, name);
      await loadConversations();
      setSelected((prev) =>
        prev?.id === conversationId ? { ...prev, name } : prev,
      );
    } catch {
      toast.error("Failed to rename group");
    }
  };

  const handleAddMembers = async (
    conversationId: string,
    userIds: string[],
  ) => {
    try {
      await chatApi.addMembers(conversationId, userIds);
      await loadConversations();
    } catch {
      toast.error("Failed to add members");
    }
  };

  const handleRemoveMember = async (conversationId: string, userId: string) => {
    try {
      await chatApi.removeMember(conversationId, userId);
      await loadConversations();
    } catch {
      toast.error("Failed to remove member");
    }
  };

  const handleDelete = async (conversationId: string) => {
    if (!confirm("Delete this group? This cannot be undone.")) return;
    try {
      await chatApi.deleteConversation(conversationId);
      setSelected(null);
      await loadConversations();
    } catch {
      toast.error("Failed to delete group");
    }
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } finally {
      disconnectSocket();
      clearAuth();
    }
  };

  // Keep selected conversation metadata (participants, name) in sync after reloads
  // but only update fields — never replace the id — so useChat doesn't re-join
  useEffect(() => {
    if (!selected) return;
    const updated = conversations.find((c) => c.id === selected.id);
    if (
      updated &&
      (updated.name !== selected.name ||
        updated.participants.length !== selected.participants.length ||
        updated.unreadCount !== selected.unreadCount)
    ) {
      setSelected(updated);
    }
  }, [conversations]);

  return (
    <div className="h-screen flex bg-gray-50">
      <UserList
        conversations={conversations}
        allUsers={allUsers}
        selectedId={selected?.id ?? null}
        currentUserId={user!.id}
        currentUsername={user!.username}
        onSelect={handleSelectConversation}
        onStartDirect={(userId) => handleSelectUser(userId)}
        onCreateGroup={handleCreateGroup}
        onLogout={handleLogout}
      />
      <ConversationPanel
        conversation={selected}
        messages={messages}
        currentUserId={user!.id}
        allUsers={allUsers}
        onSend={sendMessage}
        onRename={handleRename}
        onAddMembers={handleAddMembers}
        onRemoveMember={handleRemoveMember}
        onDelete={handleDelete}
      />
    </div>
  );
}
