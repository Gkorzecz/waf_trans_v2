import {
  acceptFriendRequest,
  rejectFriendRequest,
  getFriendshipRequests,
} from '@/apiCalls/friendsApi';
import { useUsersStore } from '@/stores/useUsersStore';
import { notify } from '@/utils/notify';

export const useFriendshipHook = () => {
  const friendshipsRequestsData = useUsersStore.use.friendshipsRequestsData();
  const deleteFriendRequest = useUsersStore.use.deleteFriendRequest();
  const setFriendshipsRequests = useUsersStore.use.setFriendshipsRequests();

  const handleGetFriendshipRequests = async () => {
    try {
      const current = useUsersStore.getState().friendshipsRequestsData;
      const cursor = current?.nextCursor ?? null;

      const res = await getFriendshipRequests(cursor);
      const data = res?.data ?? { friendshipRequests: [], nextCursor: null };

      setFriendshipsRequests(
        cursor
          ? {
              ...data,
              friendshipRequests: [
                ...(current?.friendshipRequests ?? []),
                ...(data?.friendshipRequests ?? []),
              ],
            }
          : data,
      );
    } catch (error) {
      notify.error(error.response.data.message);
    }
  };

  const handleAcceptFriendRequest = async (id) => {
    try {
      const res = await acceptFriendRequest(id);
      deleteFriendRequest(id);
      notify.show(res?.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    }
  };

  const handleRejectFriendRequest = async (id) => {
    try {
      const res = await rejectFriendRequest(id);
      deleteFriendRequest(id);
      notify.show(res?.message);
    } catch (error) {
      notify.error(error?.response?.data?.message);
    }
  };

  return {
    handleAcceptFriendRequest,
    handleRejectFriendRequest,
    friendshipsRequestsData,
    handleGetFriendshipRequests,
  };
};
