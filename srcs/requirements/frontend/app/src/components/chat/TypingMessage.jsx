import { useRoomStore } from '@/stores/useRoomStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { getAvatarUrl } from '@/utils/avatarUtils';
import { useChatStore } from '@/stores/useChatStore';
const TypingMessage = () => {
  const chatActive = useChatStore.use.chatActive();
  const typingUsers = useRoomStore.use.typingUsers()?.[chatActive?.id] || [];
  const currentUserId = useAuthStore((state) => state.user?.id);

  // Filtrer l'utilisateur actuel
  const othersTyping = typingUsers.filter(
    (user) => user.userId !== currentUserId,
  );

  if (othersTyping.length === 0) return null;
  return (
    <div className="mt-6">
      <div className={`chat chat-start`}>
        <div className="chat-image avatar">
          <div className="w-10 rounded-full">
            <img
              alt="Tailwind CSS chat bubble component"
              src={getAvatarUrl(othersTyping[0].avatarUrl)}
            />
          </div>
        </div>
        <div className={`chat-bubble bg-gray-800/70`}>
          <span>
            {othersTyping.length === 1
              ? `${othersTyping[0].username} is typing`
              : othersTyping.length === 2
                ? `${othersTyping[0].username} and ${othersTyping[1].username} are typing`
                : `${othersTyping.length} people are typing`}
          </span>
          <span> </span>
          <span className="loading loading-dots loading-xs"></span>
        </div>
      </div>
    </div>
  );
};

export default TypingMessage;
