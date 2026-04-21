import { useChatStore } from '@/stores/useChatStore';
import { useUIStore } from '@/stores/useUIStore';
import { useRoomStore } from '@/stores/useRoomStore';
import { modalIds } from '@/utils/modalIds';
import RoomDropdown from '../ui/dropdown/RoomDropdown';
import { useRoomActionsHook } from '../../hooks/useRoomActionsHook';
import { IoMdMore } from 'react-icons/io';

const RoomItem = ({ room }) => {
  const activeChat = useChatStore.use.chatActive();
  const selectedRoomTab = useUIStore.use.selectedRoomTab();
  const setRoomToJoin = useRoomStore.use.setRoomToJoin();
  const handlers = useRoomActionsHook();

  return (
    <RoomDropdown handlers={handlers} room={room}>
      <label
        htmlFor={
          selectedRoomTab == 'Others' ? modalIds.joinRoomModalId : undefined
        }
        className={`group p-3 rounded-xl hover-lift relative
          ${
            activeChat?.id === room.id
              ? 'bg-linear-to-r from-primary/20 to-purple-600/20 border border-primary/30 mb-2'
              : 'hover:bg-gray-800/50 transition-all ease-in-out duration-200 border border-transparent'
          }
      `}
      >
        <div
          className="flex items-center justify-between cursor-pointer"
          onClick={() =>
            selectedRoomTab == 'Others'
              ? setRoomToJoin(room)
              : handlers.handleMessage(room)
          }
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center
              ${
                activeChat?.id === room.id
                  ? 'bg-linear-to-br from-primary to-purple-600  shadow-lg'
                  : 'bg-gray-800'
              }
            `}
            >
              <span
                className={`text-lg ${activeChat?.id !== room.id ? 'text-gray-500' : ''}`}
              >
                #
              </span>
            </div>
            <div>
              <p className="font-semibold text-sm">{room.topic}</p>
              {room.connectedCount > 0 && (
                <p
                  className={`text-xs text-gray-400 ${activeChat?.id !== room.id ? 'text-gray-500' : ''}`}
                >
                  {room.connectedCount} member
                  {room.connectedCount > 1 ? 's' : ''} online
                </p>
              )}
            </div>
          </div>
          {(room.unreadCount > 0 && activeChat?.id !== room.id) && (
            <div className="bg-secondary/20 text-secondary rounded-full h-6 min-w-6 px-2 flex items-center justify-center text-xs font-bold border border-secondary/30">
              {room.unreadCount > 10 ? '10+' : room.unreadCount}
            </div>
          )}
        </div>
        <div
          className="absolute top-0 right-2 text-gray-500 w-5 h-full flex items-center justify-center text-2xl hover:text-gray-300"
          onClick={() =>
            selectedRoomTab != 'Others' &&
            handlers.setDropdownOpen(!handlers.dropdownOpen)
          }
        >
          <IoMdMore className="w-full h-full" />
        </div>
      </label>
    </RoomDropdown>
  );
};

export default RoomItem;
