import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from '../../../api/socket';
import type { Message } from '../../../types/chat.types';

export function useChat(currentUserId: string, conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingUsers, setTypingUsers] = useState<{ userId: string; username: string }[]>([]);
  const activeConvRef = useRef<string | null>(null);
  const authenticatedRef = useRef(false);

  const joinConversation = useCallback((convId: string) => {
    if (activeConvRef.current === convId) return;
    activeConvRef.current = convId;
    setMessages([]);
    getSocket().emit('join_conversation', { conversationId: convId });
  }, []);

  // ── Socket lifecycle ────────────────────────────────────────────────────────

  useEffect(() => {
    const socket = getSocket();

    // If socket is already authenticated when this effect runs, mark it
    if (socket.connected) {
      authenticatedRef.current = true;
    }

    const onAuthenticated = () => {
      authenticatedRef.current = true;
      // Re-join active conversation after reconnect
      if (activeConvRef.current) {
        socket.emit('join_conversation', { conversationId: activeConvRef.current });
      }
    };

    const onDisconnect = () => {
      authenticatedRef.current = false;
    };

    const onHistory = ({ messages: msgs }: { messages: Message[] }) => {
      setMessages(msgs);
    };

    const onNewMessage = (msg: Message) => {
      if (msg.conversationId === activeConvRef.current) {
        setMessages((prev) => [...prev, msg]);
      }
    };

const onUserTyping = (data: { conversationId: string; userId: string; username: string }) => {
    if (data.conversationId === activeConvRef.current) {
      setTypingUsers((prev) => {
        // Prevent duplicate entries for the same user
        if (prev.some((u) => u.userId === data.userId)) return prev;
        return [...prev, { userId: data.userId, username: data.username }];
      });
    }
  };

    const onUserStopTyping = (data: { conversationId: string; userId: string }) => {
      if (data.conversationId === activeConvRef.current) {
        setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
      }
    }
    socket.on('socket_authenticated', onAuthenticated);
    socket.on('disconnect', onDisconnect);
    socket.on('conversation_history', onHistory);
    socket.on('new_message', onNewMessage);
    socket.on('user_typing', onUserTyping);
    socket.on('user_stop_typing', onUserStopTyping);

    return () => {
      socket.off('socket_authenticated', onAuthenticated);
      socket.off('disconnect', onDisconnect);
      socket.off('conversation_history', onHistory);
      socket.off('new_message', onNewMessage);
      socket.off('user_typing', onUserTyping);
      socket.off('user_stop_typing', onUserStopTyping);
    };
  }, []);

  // ── Join when conversationId changes ────────────────────────────────────────

  useEffect(() => {
    if (!conversationId) return;

    const socket = getSocket();

    if (socket.connected) {
      // Already connected — join immediately
      joinConversation(conversationId);
    } else {
      // Wait for authentication then join
      const onAuthenticated = () => joinConversation(conversationId);
      socket.once('socket_authenticated', onAuthenticated);
      return () => { socket.off('socket_authenticated', onAuthenticated); };
    }
  }, [conversationId, joinConversation]);

  // ── Mark read ───────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!activeConvRef.current) return;
    const hasUnread = messages.some((m) => m.senderId !== currentUserId);
    if (hasUnread) {
      getSocket().emit('mark_read', { conversationId: activeConvRef.current });
    }
  }, [messages, currentUserId]);

  // ── Send ────────────────────────────────────────────────────────────────────

  const sendMessage = useCallback((content: string) => {
    if (!activeConvRef.current || !content.trim()) return;
    getSocket().emit('send_message', {
      conversationId: activeConvRef.current,
      content: content.trim(),
    });
  }, []);

  return { messages, sendMessage, typingUsers };
}
