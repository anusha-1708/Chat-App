import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Send,
  MessageCircle,
  UserPlus,
  UserMinus,
  Pencil,
  Trash2,
  X,
  Check,
} from "lucide-react";
import type {
  ConversationSummary,
  Message,
  ChatUser,
} from "../../../types/chat.types";
import MessageBubble from "./MessageBubble";
import { getSocket } from "../../../api/socket";
interface Props {
  conversation: ConversationSummary | null;
  messages: Message[];
  currentUserId: string;
  allUsers: ChatUser[];
  onSend: (content: string) => void;
  onRename: (conversationId: string, name: string) => void;
  onAddMembers: (conversationId: string, userIds: string[]) => void;
  onRemoveMember: (conversationId: string, userId: string) => void;
  onDelete: (conversationId: string) => void;
}

function AddMembersModal({
  conversation,
  allUsers,
  onClose,
  onAdd,
}: {
  conversation: ConversationSummary;
  allUsers: ChatUser[];
  onClose: () => void;
  onAdd: (userIds: string[]) => void;
}) {
  const memberIds = new Set(conversation.participants.map((p) => p.userId));
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-xl w-72 p-5 flex flex-col gap-4">
        <h2 className="font-semibold text-gray-900">Add Members</h2>
        <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
          {allUsers
            .filter((u) => !memberIds.has(u.id))
            .map((u) => (
              <label
                key={u.id}
                className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selected.has(u.id)}
                  onChange={() => toggle(u.id)}
                  className="accent-indigo-600"
                />
                <span className="text-sm text-gray-800">{u.username}</span>
              </label>
            ))}
        </div>
        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onAdd(Array.from(selected));
              onClose();
            }}
            disabled={selected.size === 0}
            className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ConversationPanel({
  conversation,
  messages,
  currentUserId,
  allUsers,
  onSend,
  onRename,
  onAddMembers,
  onRemoveMember,
  onDelete,
}: Props) {
  const [text, setText] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [showAddMembers, setShowAddMembers] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isTypingRef = useRef(false);
  const stopTypingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 text-gray-400">
        <MessageCircle size={48} className="mb-3 text-gray-200" />
        <p className="text-sm">Select a conversation to start chatting</p>
      </div>
    );
  }

  const isGroup = conversation.type === "GROUP";
  const isAdmin = conversation.participants.some(
    (p) => p.userId === currentUserId && p.role === "ADMIN",
  );

  const displayName = isGroup
    ? (conversation.name ?? "Unnamed Group")
    : (conversation.participants.find((p) => p.userId !== currentUserId)?.user
        .username ?? "Unknown");

  const handleSend = () => {
    if (!text.trim()) return;
    if (stopTypingTimeoutRef.current)
      clearTimeout(stopTypingTimeoutRef.current);
    isTypingRef.current = false;
    getSocket().emit("stop_typing", { conversationId: conversation.id });

    onSend(text);
    setText("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const startRename = () => {
    setNewName(conversation.name ?? "");
    setRenaming(true);
  };

  const submitRename = () => {
    if (newName.trim()) onRename(conversation.id, newName.trim());
    setRenaming(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLHtmlTextAreaElement>) => {
    setText(e.target.value);

    if (!conversation) return;
    const socket = getSocket();

    // If not currently marked as typing, send event immediately
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing", { conversationId: conversation.id });
    }

    if (stopTypingTimeoutRef.current) return stopTypingTimeoutRef.current;
    stopTypingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit("stop_typing", { conversationId: conversation.id });
    }, 2500); // 2.5 seconds threshold
  };

  return (
    <>
      <div className="flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div className="px-5 py-3 border-b border-gray-100 bg-white flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-sm flex-shrink-0">
            {displayName[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            {renaming ? (
              <div className="flex items-center gap-1">
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submitRename()}
                  className="text-sm border-b border-indigo-400 focus:outline-none flex-1"
                />
                <button
                  onClick={submitRename}
                  className="p-1 text-indigo-600 hover:text-indigo-800"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => setRenaming(false)}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <p className="font-semibold text-gray-900 text-sm truncate">
                {displayName}
              </p>
            )}
            {isGroup && (
              <p className="text-xs text-gray-400">
                {conversation.participants.length} members
              </p>
            )}
          </div>

          {/* Group admin actions */}
          {isGroup && isAdmin && !renaming && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowAddMembers(true)}
                title="Add members"
                className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
              >
                <UserPlus size={15} />
              </button>
              <button
                onClick={startRename}
                title="Rename group"
                className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
              >
                <Pencil size={15} />
              </button>
              <button
                onClick={() => onDelete(conversation.id)}
                title="Delete group"
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>

        {/* Members strip for groups */}
        {isGroup && (
          <div className="px-5 py-2 bg-white border-b border-gray-50 flex items-center gap-2 overflow-x-auto">
            {conversation.participants.map((p) => (
              <div
                key={p.userId}
                className="flex items-center gap-1 flex-shrink-0"
              >
                <span className="text-xs text-gray-500">{p.user.username}</span>
                {isAdmin && p.userId !== currentUserId && (
                  <button
                    onClick={() => onRemoveMember(conversation.id, p.userId)}
                    className="text-gray-300 hover:text-red-400 transition-colors"
                    title={`Remove ${p.user.username}`}
                  >
                    <UserMinus size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-2 bg-gray-50">
          {messages.length === 0 ? (
            <p className="text-center text-sm text-gray-400 mt-8">
              No messages yet. Say hello!
            </p>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isOwn={msg.senderId === currentUserId}
              />
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="px-4 py-3 border-t border-gray-100 bg-white flex items-end gap-2">
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 resize-none px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent max-h-32 overflow-y-auto"
          />
          <button
            onClick={handleSend}
            disabled={!text.trim()}
            className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      {showAddMembers && (
        <AddMembersModal
          conversation={conversation}
          allUsers={allUsers}
          onClose={() => setShowAddMembers(false)}
          onAdd={(userIds) => onAddMembers(conversation.id, userIds)}
        />
      )}
    </>
  );
}
