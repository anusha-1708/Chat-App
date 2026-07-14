import { useState } from 'react';
import { LogOut, MessageCircle, Users, Plus } from 'lucide-react';
import type { ConversationSummary, ChatUser } from '../../../types/chat.types';

interface Props {
  conversations: ConversationSummary[];
  allUsers: ChatUser[];
  selectedId: string | null;
  currentUserId: string;
  currentUsername: string;
  onSelect: (conv: ConversationSummary) => void;
  onStartDirect: (userId: string) => void;
  onCreateGroup: (name: string, userIds: string[]) => void;
  onLogout: () => void;
}

function Avatar({ name, size = 9 }: { name: string; size?: number }) {
  return (
    <div
      className={`w-${size} h-${size} rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-sm flex-shrink-0`}
    >
      {name[0].toUpperCase()}
    </div>
  );
}

function CreateGroupModal({
  allUsers,
  currentUserId,
  onClose,
  onCreate,
}: {
  allUsers: ChatUser[];
  currentUserId: string;
  onClose: () => void;
  onCreate: (name: string, userIds: string[]) => void;
}) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const handleSubmit = () => {
    if (!name.trim() || selected.size < 2) return;
    onCreate(name.trim(), Array.from(selected));
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-xl w-80 p-5 flex flex-col gap-4">
        <h2 className="font-semibold text-gray-900">New Group</h2>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Group name"
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
          {allUsers
            .filter((u) => u.id !== currentUserId)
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
                <Avatar name={u.username} size={7} />
                <span className="text-sm text-gray-800">{u.username}</span>
              </label>
            ))}
        </div>
        <p className="text-xs text-gray-400">Select at least 2 members</p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!name.trim() || selected.size < 2}
            className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-40"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}

export default function UserList({
  conversations,
  allUsers,
  selectedId,
  currentUserId,
  currentUsername,
  onSelect,
  onStartDirect,
  onCreateGroup,
  onLogout,
}: Props) {
  const [tab, setTab] = useState<'direct' | 'group'>('direct');
  const [showModal, setShowModal] = useState(false);

  const directConvs = conversations.filter((c) => c.type === 'DIRECT');
  const groupConvs = conversations.filter((c) => c.type === 'GROUP');

  // Users who don't have an existing DM conversation yet
  const dmUserIds = new Set(
    directConvs.flatMap((c) => c.participants.map((p) => p.userId)),
  );
  const usersWithoutDm = allUsers.filter(
    (u) => u.id !== currentUserId && !dmUserIds.has(u.id),
  );

  const filtered = tab === 'direct' ? directConvs : groupConvs;

  const getDisplayName = (conv: ConversationSummary) => {
    if (conv.type === 'GROUP') return conv.name ?? 'Unnamed Group';
    const other = conv.participants.find((p) => p.userId !== currentUserId);
    return other?.user.username ?? 'Unknown';
  };

  return (
    <>
      <div className="w-72 flex flex-col border-r border-gray-100 bg-white">
        {/* Brand header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center">
              <MessageCircle size={16} className="text-white" />
            </div>
            <span className="font-bold text-gray-900">Chatify</span>
          </div>
          <button
            onClick={onLogout}
            title="Logout"
            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut size={16} />
          </button>
        </div>

        {/* Current user */}
        <div className="px-5 py-3 border-b border-gray-50">
          <p className="text-xs text-gray-400">Signed in as</p>
          <p className="text-sm font-medium text-gray-700 truncate">@{currentUsername}</p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          <button
            onClick={() => setTab('direct')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
              tab === 'direct'
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <MessageCircle size={13} /> DMs
          </button>
          <button
            onClick={() => setTab('group')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
              tab === 'group'
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <Users size={13} /> Groups
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto py-2">
          {tab === 'group' && (
            <button
              onClick={() => setShowModal(true)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <Plus size={15} /> New Group
            </button>
          )}

          {/* Existing conversations */}
          {filtered.map((conv) => {
            const name = getDisplayName(conv);
            return (
              <button
                key={conv.id}
                onClick={() => onSelect(conv)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                  selectedId === conv.id
                    ? 'bg-indigo-50 border-r-2 border-indigo-600'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="relative flex-shrink-0">
                  <Avatar name={name} />
                  {conv.unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-indigo-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{name}</p>
                  {conv.lastMessage && (
                    <p className="text-xs text-gray-400 truncate">{conv.lastMessage}</p>
                  )}
                </div>
              </button>
            );
          })}

          {/* DM tab: users without a conversation yet */}
          {tab === 'direct' && usersWithoutDm.length > 0 && (
            <>
              {filtered.length > 0 && (
                <p className="px-4 pt-3 pb-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                  Start a conversation
                </p>
              )}
              {usersWithoutDm.map((u) => (
                <button
                  key={u.id}
                  onClick={() => onStartDirect(u.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                >
                  <Avatar name={u.username} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{u.username}</p>
                    <p className="text-xs text-gray-400 truncate">{u.email}</p>
                  </div>
                </button>
              ))}
            </>
          )}

          {tab === 'direct' && filtered.length === 0 && usersWithoutDm.length === 0 && (
            <p className="text-center text-sm text-gray-400 mt-8">No other users found</p>
          )}
          {tab === 'group' && filtered.length === 0 && (
            <p className="text-center text-sm text-gray-400 mt-8">No groups yet</p>
          )}
        </div>
      </div>

      {showModal && (
        <CreateGroupModal
          allUsers={allUsers}
          currentUserId={currentUserId}
          onClose={() => setShowModal(false)}
          onCreate={onCreateGroup}
        />
      )}
    </>
  );
}
