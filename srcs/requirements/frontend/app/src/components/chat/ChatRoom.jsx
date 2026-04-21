import { useUIStore } from '@/stores/useUIStore';
import { useChatStore } from '@/stores/useChatStore';
import ChatRoomContent from './ChatRoomContent';

const ChatRoom = () => {
  const chatActive = useChatStore.use.chatActive();
  const selectedNavbar = useUIStore.use.selectedNavbar();
  const desktopProfileActive = useUIStore.use.desktopProfileActive();

  return (
    <div
      className={`${selectedNavbar === 'chat' ? 'flex' : 'hidden'}  w-full flex-col pb-20 h-screen lg:pb-2 lg:${!desktopProfileActive ? 'flex' : 'hidden'}`}
    >
      {!chatActive ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-400 text-sm">
            Select a chat to start messaging
          </p>
        </div>
      ) : (
        <ChatRoomContent />
      )}
    </div>
  );
};

export default ChatRoom;
