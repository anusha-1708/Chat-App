import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from '../../../api/socket';
import type { Message } from '../../../types/chat.types';

export function useChat(currentUserId: string, receiverId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(getSocket());

  // Track which conversation is currently joined to avoid duplicate joins
  const joinedReceiverRef = useRef<string | null>(null);

  useEffect(() => {
    const socket = socketRef.current;

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    const onAuthenticated = () => {
      setConnected(true);
      // Re-join conversation after reconnect if one was active
      if (joinedReceiverRef.current) {
        socket.emit('join_conversation', { receiverId: joinedReceiverRef.current });
      }
    };

    const onHistory = (history: Message[]) => setMessages(history);

    const onNewMessage = (msg: Message) => {
      if (
        (msg.senderId === currentUserId && msg.receiverId === joinedReceiverRef.current) ||
        (msg.senderId === joinedReceiverRef.current && msg.receiverId === currentUserId)
      ) {
        setMessages((prev) => [...prev, msg]);
      }
    };

    const onMessagesRead = ({ senderId }: { senderId: string; readerId: string }) => {
      if (senderId === currentUserId) {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === currentUserId ? { ...m, status: 'READ' } : m)),
        );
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

  // Join conversation when receiverId changes
  useEffect(() => {
    if (!receiverId || !connected) return;
    if (joinedReceiverRef.current === receiverId) return;

    joinedReceiverRef.current = receiverId;
    setMessages([]);
    socketRef.current.emit('join_conversation', { receiverId });
  }, [receiverId, connected]);

  // Mark messages as read when opening a conversation
  useEffect(() => {
    if (!receiverId || !connected) return;
    const unread = messages.some(
      (m) => m.senderId === receiverId && m.status !== 'READ',
    );
    if (unread) {
      socketRef.current.emit('mark_read', { senderId: receiverId });
    }
  }, [receiverId, connected, messages]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!receiverId || !content.trim()) return;
      socketRef.current.emit('send_message', { receiverId, content: content.trim() });
    },
    [receiverId],
  );

  return { messages, connected, sendMessage };
}
