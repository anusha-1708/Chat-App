import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from '../../../api/socket';
import { chatApi } from '../../../api/chat.api';
import type { Message } from '../../../types/chat.types';

export function useChat(currentUserId: string, receiverId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [connected, setConnected] = useState(false);

  // Stable ref to the active conversationId so socket listeners can access it
  const conversationIdRef = useRef<string | null>(null);

  // ── Socket lifecycle ────────────────────────────────────────────────────────

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    const onAuthenticated = () => {
      setConnected(true);
      // Re-join after reconnect if a conversation was active
      if (conversationIdRef.current) {
        getSocket().emit('join_conversation', { conversationId: conversationIdRef.current });
      }
    };

    const onHistory = ({ messages }: { messages: Message[] }) => {
      setMessages(messages);
    };

    const onNewMessage = (msg: Message) => {
      if (msg.conversationId === conversationIdRef.current) {
        setMessages((prev) => [...prev, msg]);
      }
    };

    const onMessagesRead = ({
      conversationId,
      readerId,
    }: {
      conversationId: string;
      readerId: string;
      lastReadMessageId: string | null;
    }) => {
      // Only update UI if it's the active conversation and someone else read it
      if (conversationId === conversationIdRef.current && readerId !== currentUserId) {
        setMessages((prev) => [...prev]);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('socket_authenticated', onAuthenticated);
    socket.on('conversation_history', onHistory);
    socket.on('new_message', onNewMessage);
    socket.on('messages_read', onMessagesRead);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('socket_authenticated', onAuthenticated);
      socket.off('conversation_history', onHistory);
      socket.off('new_message', onNewMessage);
      socket.off('messages_read', onMessagesRead);
    };
  }, [currentUserId]);

  // ── Join conversation when receiver changes ─────────────────────────────────

  useEffect(() => {
    if (!receiverId || !connected) return;

    let cancelled = false;

    const join = async () => {
      try {
        const conversation = await chatApi.getOrCreateDirect(receiverId);
        if (cancelled) return;

        conversationIdRef.current = conversation.id;
        setMessages([]);
        getSocket().emit('join_conversation', { conversationId: conversation.id });
      } catch {
        // conversation fetch failed — socket join won't happen
      }
    };

    join();

    return () => { cancelled = true; };
  }, [receiverId, connected]);

  // ── Mark read when conversation opens or new messages arrive ───────────────

  useEffect(() => {
    if (!connected || !conversationIdRef.current) return;

    const hasUnread = messages.some((m) => m.senderId !== currentUserId);
    if (hasUnread) {
      getSocket().emit('mark_read', { conversationId: conversationIdRef.current });
    }
  }, [receiverId, connected, messages, currentUserId]);

  // ── Send message ────────────────────────────────────────────────────────────

  const sendMessage = useCallback((content: string) => {
    if (!conversationIdRef.current || !content.trim()) return;
    getSocket().emit('send_message', {
      conversationId: conversationIdRef.current,
      content: content.trim(),
    });
  }, []);

  return { messages, connected, sendMessage };
}
