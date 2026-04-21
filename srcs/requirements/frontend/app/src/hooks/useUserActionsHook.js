import { useEffect, useRef, useState } from 'react';
import {
  blockUser,
  unblockUser,
  sendFriendRequest,
  removeFriend,
} from '@/apiCalls/friendsApi';
import { notify } from '@/utils/notify';
import { useUsersStore } from '@/stores/useUsersStore';
import { useUIStore } from '@/stores/useUIStore';
import { useChatStore } from '@/stores/useChatStore';

export const useUserActionsHook = () => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const selectedUserTab = useUIStore.use.selectedUserTab();
  const setChatActive = useChatStore.use.setChatActive();
  const chatActive = useChatStore.use.chatActive();

  const handleMessage = (id, topic) => {
    setChatActive({ id, topic });
    setDropdownOpen(false);
  };

  const handleRevokeRequest = async (userId, roomId) => {
    try {
      const res = await removeFriend(userId);
      roomId === chatActive?.id && setChatActive(null);
      useUsersStore.getState().deleteOneUser(userId, 'friends');
      notify.show(res.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    }
    setDropdownOpen(false);
  };

  const handleFriendRequest = async (id) => {
    try {
      const res = await sendFriendRequest(id);
      notify.show(res.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    }
    setDropdownOpen(false);
  };

  const handleUnblockUser = async (id) => {
    try {
      const res = await unblockUser(id);
      useUsersStore.getState().updateBlockStatus(id, false);
      notify.show(res.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    }
    setDropdownOpen(false);
  };

  const handleBlockUser = async (id) => {
    try {
      const res = await blockUser(id);
      useUsersStore.getState().updateBlockStatus(id, true);

      notify.show(res.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    }
    setDropdownOpen(false);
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
    dropdownOpen,
    setDropdownOpen,
    dropdownRef,
    handleFriendRequest,
    handleRevokeRequest,
    handleBlockUser,
    handleUnblockUser,
    selectedUserTab,
    handleMessage,
  };
};
