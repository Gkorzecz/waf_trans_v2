import { useEffect, useRef, useState } from 'react';
import { useUIStore } from '@/stores/useUIStore';
import { useChatStore } from '@/stores/useChatStore';
import { leaveRoom } from '../apiCalls/roomApi';
import { notify } from '@/utils/notify';
import { useRoomStore } from '../stores/useRoomStore';

export const useRoomActionsHook = () => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const selectedRoomTab = useUIStore.use.selectedRoomTab();
  const setChatActive = useChatStore.use.setChatActive();
  const chatActive = useChatStore.use.chatActive();
  const handleMessage = (room) => {
    setChatActive(room);
    setDropdownOpen(false);
  };

  const handleLeaveRoom = async (roomId) => {
    try {
      const res = await leaveRoom(roomId);
      roomId === chatActive?.id && setChatActive(null);
      useRoomStore.getState().deleteRoom(roomId);
      notify.show(res.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    } finally {
      setDropdownOpen(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  });
  return {
    handleMessage,
    selectedRoomTab,
    dropdownOpen,
    setDropdownOpen,
    dropdownRef,
    handleLeaveRoom,
  };
};
