import { useUsersStore } from '@/stores/useUsersStore.js';
import { useUIStore } from '@/stores/useUIStore.js';
import { use, useEffect } from 'react';
import { getUsersByRoom } from '@/apiCalls/friendsApi';
import { useChatStore } from '@/stores/useChatStore';
import { searchUsersByRoom } from '@/apiCalls/roomApi';
import { notify } from '@/utils/notify';
export const useUserHook = () => {
  const users = useUsersStore.use.users();
  const selectedUserTab = useUIStore.use.selectedUserTab();
  const chatActive = useChatStore.use.chatActive();
  const usersSearchValue = useUIStore.use.usersSearchValue();
  const setUsers = useUsersStore.use.setUsers();
  const searchUserData = useUsersStore.use.searchUserData();
  const setUsersSearchValue = useUIStore.use.setUsersSearchValue();
  const isSearching = usersSearchValue.length >= 5;
  const setSearchUserData = useUsersStore.use.setSearchUserData();
  const setChatActive = useChatStore.use.setChatActive();
  const fetchUsers = async () => {
    try {
      if (selectedUserTab.toLowerCase() === 'others') {
        useUsersStore.getState().setUsers([]);
        return;
      }
      const res = await getUsersByRoom(
        selectedUserTab.toLowerCase(),
        users?.nextCursor,
      );
      const data = res.data;
      setUsers(
        users?.nextCursor
          ? { ...data, friends: [...(users?.friends || []), ...data.friends] }
          : data,
      );
      setUsers(res.data);

      // useUsersStore.getState().setUsers(res.data);
    } catch (error) {
      notify.error(error.response?.data?.message || 'Failed to fetch users');
    }
  };

  const handleUsersSearch = async () => {
    if (!chatActive?.id) return;
    try {
      const res = await searchUsersByRoom(
        usersSearchValue,
        selectedUserTab.toLowerCase(),
        searchUserData?.nextCursor,
      );
      const data = res.data;
      setSearchUserData(
        searchUserData?.nextCursor
          ? { ...data, users: [...(searchUserData?.users || []), ...data.users] }
          : data,
      );
    } catch (error) {
      notify.error(error.response?.data?.message || 'Failed to search users');
    }
  };

  useEffect(() => {
    if (!isSearching) fetchUsers();
    else handleUsersSearch();
  }, [selectedUserTab, usersSearchValue]);

  useEffect(() => {
    if (usersSearchValue?.length > 0) {
      setUsersSearchValue('');
    }
    if(searchUserData !== null) {
      setSearchUserData(null);
    }
  }, [selectedUserTab]);
  return {
    usersData: isSearching ? searchUserData : users,
	  users: isSearching ? searchUserData?.users : users?.[selectedUserTab.toLowerCase()],
    selectedUserTab,
    fetchUsers: isSearching ? handleUsersSearch : fetchUsers,
    isSearching,
  };
};
