import { useEffect, useRef, useState } from 'react';
import { getRooms, searchRoomsByTopic } from '@/apiCalls/roomApi';
import { useRoomStore } from '@/stores/useRoomStore';
import { notify } from '@/utils/notify';
import { useUIStore } from '@/stores/useUIStore';
import { useChatStore } from '@/stores/useChatStore';

export const useRoomHook = () => {
  const selectedRoomTab = useUIStore.use.selectedRoomTab();
  const setRooms = useRoomStore.use.setRoomsData();
  const rooms = useRoomStore.use.roomsData();
  const searchRoomData = useRoomStore.use.searchRoomData();
  const setSearchRoomData = useRoomStore.use.setSearchRoomData();
  const chatActive = useChatStore.use.chatActive();
  const setChatActive = useChatStore.use.setChatActive();
  const roomSearchValue = useUIStore.use.roomSearchValue();
  const setRoomSearchValue = useUIStore.use.setRoomSearchValue();
  const isSearching = roomSearchValue.length >= 5;

  const fetchRooms = async () => {
    try {
      if (selectedRoomTab === 'Others') {
        setRooms([]);
        return;
      }
      const res = await getRooms(selectedRoomTab, rooms?.nextCursor);
      const data = res.data;
      if (!chatActive?.id && data?.rooms?.length > 0) {
        setChatActive(data?.rooms[0]);
      }
      setRooms(
        rooms?.nextCursor
          ? { ...data, rooms: [...(rooms?.rooms || []), ...data.rooms] }
          : data,
      );
    } catch (error) {
      notify.error(error.response?.data?.message || 'Failed to fetch rooms');
    }
  };

  const handleRoomsSearch = async () => {
    try {
      const res = await searchRoomsByTopic(
        roomSearchValue,
        selectedRoomTab.toLowerCase(),
        searchRoomData?.nextCursor || null,
      );
      const data = res.data;
      setSearchRoomData(
        searchRoomData?.nextCursor
          ? {
              ...data,
              rooms: [...(searchRoomData?.rooms || []), ...data.rooms],
            }
          : data,
      );
    } catch (error) {
      notify.error(error.response?.data?.message || 'Failed to search rooms');
    }
  };

  useEffect(() => {
    if (!isSearching) fetchRooms();
    else handleRoomsSearch();
  }, [selectedRoomTab, roomSearchValue]);

  useEffect(() => {
    if (roomSearchValue?.length > 0) {
      setRoomSearchValue('');
    }
    if (searchRoomData !== null) {
      setSearchRoomData(null);
    }
  }, [selectedRoomTab]);

  return {
    rooms: isSearching ? searchRoomData : rooms,
    selectedRoomTab,
    fetchRooms: isSearching ? handleRoomsSearch : fetchRooms,
    isSearching,
  };
};
