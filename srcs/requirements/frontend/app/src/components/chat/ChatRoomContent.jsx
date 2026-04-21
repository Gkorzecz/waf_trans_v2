import { IoSendSharp } from 'react-icons/io5';
import SearchInput from '../SearchInput';
import { useUIStore } from '@/stores/useUIStore';
import { useChatStore } from '@/stores/useChatStore';
import { useChatHook } from '@/hooks/useChatHook';
import { ChatList } from './ChatList';

const ChatRoomContent = () => {
  const chat = useChatStore.use.chat();
  const chatSearchValue = useUIStore.use.chatSearchValue();
  const setChatSearchValue = useUIStore.use.setChatSearchValue();
  const chatActive = useChatStore.use.chatActive();
  const { handleMessageSubmit, handleKeyDown, handleChange } = useChatHook();
  const isSearching = chatSearchValue.length >= 5;

  return (
    <>
      <div className="p-4 h-20 border-b border-gray-800/50 lg:px-6 flex items-center justify-between backdrop-blur-sm bg-gray-900/80 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-linear-to-br from-primary to-purple-600 flex items-center justify-center shadow-lg">
            <span className="text-lg">#</span>
          </div>
          <div>
            <p className="hidden font-semibold sm:block">{chatActive?.topic}</p>
            <p className="block font-semibold sm:hidden">
              {chatActive?.topic.slice(0, 15)}...
            </p>
            {chatActive?.connectedCount > 0 && (
              <p className="hidden text-xs text-gray-500 sm:block">
                {chatActive.connectedCount} member
                {chatActive.connectedCount > 1 ? 's' : ''} online
              </p>
            )}
          </div>
        </div>
        <div className="max-w-55 md:max-w-full">
          <SearchInput
            placeholder="Search message..."
            setValue={setChatSearchValue}
            value={chatSearchValue}
          />
        </div>
      </div>
      {!chat?.messages?.length && !isSearching && (
        <p className="text-gray-400 text-sm text-center mt-10">
          No messages yet. Start the conversation!
        </p>
      )}
      {!chat?.messages?.length && isSearching && (
        <p className="text-gray-400 text-sm text-center mt-10">
          No messages found!
        </p>
      )}
      <ChatList
        isSearching={isSearching}
        searchValue={chatSearchValue}
        setChatSearchValue={setChatSearchValue}
      />

      <div className="p-4 border-t border-gray-800/50 backdrop-blur-sm bg-gray-900/80">
        <div className="max-w-4xl mx-auto">
          <form
            className="glass rounded-xl p-3 flex gap-3"
            onSubmit={handleMessageSubmit}
          >
            <textarea
              maxLength="2000"
              placeholder="Type your message..."
              onChange={handleChange}
              rows="1"
              className="flex-1 bg-transparent resize-none outline-none text-sm placeholder-gray-500 py-2 px-2"
              onKeyDown={handleKeyDown}
            ></textarea>
            <button
              type="submit"
              className="cursor-pointer w-10 h-10 rounded-xl bg-linear-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 flex items-center justify-center shadow-lg shadow-primary/20 hover-lift flex-shrink-0"
            >
              <IoSendSharp className="text-white text-xl" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
};

export default ChatRoomContent;
