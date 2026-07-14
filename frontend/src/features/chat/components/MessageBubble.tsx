import type { Message } from '../../../types/chat.types';

interface Props {
  message: Message;
  isOwn: boolean;
}

export default function MessageBubble({ message, isOwn }: Props) {
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[70%] px-4 py-2 rounded-2xl text-sm ${
          isOwn
            ? 'bg-indigo-600 text-white rounded-br-sm'
            : 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm shadow-sm'
        }`}
      >
        {!isOwn && (
          <p className="text-[11px] font-semibold text-indigo-500 mb-0.5">
            {message.sender.username}
          </p>
        )}
        <p className="break-words">{message.content}</p>
        <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
          <span className={`text-[11px] ${isOwn ? 'text-indigo-200' : 'text-gray-400'}`}>
            {time}
          </span>
        </div>
      </div>
    </div>
  );
}
