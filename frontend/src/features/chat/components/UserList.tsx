import { LogOut, MessageCircle } from 'lucide-react';
import type { ChatUser } from '../../../types/chat.types';

interface Props {
  users: ChatUser[];
  selectedId: string | null;
  onSelect: (user: ChatUser) => void;
  onLogout: () => void;
  currentUsername: string;
}

export default function UserList({ users, selectedId, onSelect, onLogout, currentUsername }: Props) {
  return (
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

      {/* User list */}
      <div className="flex-1 overflow-y-auto py-2">
        {users.length === 0 ? (
          <p className="text-center text-sm text-gray-400 mt-8">No other users yet</p>
        ) : (
          users.map((user) => (
            <button
              key={user.id}
              onClick={() => onSelect(user)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                selectedId === user.id
                  ? 'bg-indigo-50 border-r-2 border-indigo-600'
                  : 'hover:bg-gray-50'
              }`}
            >
              <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-sm flex-shrink-0">
                {user.username[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{user.username}</p>
                <p className="text-xs text-gray-400 truncate">{user.email}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
