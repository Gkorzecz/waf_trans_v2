import api from '@/lib/axios';

export const getUsersByRoom = async (status, cursor) => {
  const res = await api.get(
    `room/users/${status.toLowerCase()}?${cursor ? 'cursor=' + cursor : ''}`,
  );
  return res.data;
};

export const getFriendshipRequests = async (cursor) => {
  const res = await api.get(
    `friendship/requests${cursor ? `?cursor=${cursor}` : ''}`,
  );
  return res.data;
};

export const removeFriend = async (userId) => {
  const res = await api.delete('friendship', { data: { id: userId } });
  return res.data;
};

// FRIEND REQUESTS
export const sendFriendRequest = async (id) => {
  const res = await api.post(`friendship/request`, { id });
  return res.data;
};

export const acceptFriendRequest = async (requestId) => {
  const res = await api.patch(`friendship/request`, {
    id: requestId,
    status: true,
  });
  return res.data;
};

export const rejectFriendRequest = async (requestId) => {
  const res = await api.patch(`friendship/request`, {
    id: requestId,
    status: false,
  });
  return res.data;
};

// BLOCK/UNBLOCK USERS
export const blockUser = async (userId) => {
  const res = await api.post(`user/block`, { id: userId });
  return res.data;
};

export const unblockUser = async (userId) => {
  const res = await api.delete(`user/block`, { data: { id: userId } });
  return res.data;
};
