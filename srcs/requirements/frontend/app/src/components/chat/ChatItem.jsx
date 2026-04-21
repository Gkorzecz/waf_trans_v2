import { useAuthStore } from '@/stores/useAuthStore';
import { getAvatarUrl } from '@/utils/avatarUtils';
import { timeAgo } from '@/utils/timer';
const ChatItem = ({ chat }) => {
  const user = useAuthStore.use.user();

  return (
    <div>
      <div
        className={`chat ${chat.senderId === user?.id ? 'chat-end' : 'chat-start'}`}
      >
        <div className="chat-image avatar">
          <div className="w-10 rounded-full">
            <img
              alt="Tailwind CSS chat bubble component"
              src={getAvatarUrl(chat.avatarUrl)}
            />
          </div>
        </div>
        <div className="chat-header  flex items-center gap-2 mb-1">
          <p className="text-sm font-semibold">{chat.senderId === user?.id ? 'You' : chat.username}</p>
          <time className="text-xs opacity-50">{timeAgo(chat.createdAt)}</time>
        </div>
        <div
          className={`chat-bubble ${chat.senderId === user?.id ? 'bg-linear-to-r from-primary to-purple-600' : 'bg-gray-800/70'}`}
        >
          {chat?.content}
        </div>
        <div className="chat-footer opacity-50">{chat.status}</div>
      </div>
    </div>
  );
};

export default ChatItem;
