import { useState, useRef } from 'react';
import { useRoomHook } from '@/hooks/useRoomsHook';
import RoomItem from './RoomItem';
import usePaginationHooks from '@/hooks/usePaginationHooks';
const RoomList = () => {
  const { rooms, selectedRoomTab, fetchRooms, isSearching } = useRoomHook();
  const [isWaiting, setIsWaiting] = useState(false);
  const { observerTarget } = usePaginationHooks({
    data: rooms,
    filter: selectedRoomTab,
    getNewData: fetchRooms,
    setIsWaiting,
  });


  return (
    <div className="flex flex-col gap-4 overflow-y-auto custom-scrollbar flex-1 min-h-0 lg:pb-20 lg:gap-2 ">
      {rooms?.rooms?.length > 0 && (
        <p className="text-gray-400 text-xs">Available rooms</p>
      )}
      {(rooms?.rooms?.length === 0 || !rooms?.rooms) &&
        (selectedRoomTab === 'Joined' ? (
          <p className="text-gray-400 text-sm text-center">
            No room {isSearching ? 'matching your search' : 'available'}
          </p>
        ) : (
          <p className="text-gray-400 text-sm text-center">
            {isSearching
              ? 'No room matching your search'
              : 'Search a new room to join'}
          </p>
        ))}
      {rooms?.rooms?.map((room) => (
        <RoomItem key={room.id} room={room} />
      ))}
      {isWaiting && (
        <div className="w-full flex justify-center">
          <span className="loading loading-dots loading-sm text-primary text-3xl text-center"></span>
        </div>
      )}
      <div ref={observerTarget}></div>
    </div>
  );
};

export default RoomList;
