import api from '@/lib/axios';

export const createRoom = async (topic) => {
  const res = await api.post(`room/create`, {
    topic,
  });
  return res.data;
};

export const getRooms = async (status, cursor) => {
  const res = await api.get(
    `rooms/${status.toLowerCase()}${cursor ? `?cursor=${cursor}` : ''}`,
  );
  return res.data;
};

export const joinRoom = async (id) => {
  const res = await api.post(`room/join`, {
    id,
  });
  return res.data;
};

export const leaveRoom = async (id) => {
  const res = await api.post(`room/leave`, {
    id,
  });
  return res.data;
};

export const searchRoomsByTopic = async (keyword, filter, cursor) => {
  const res = await api.get(
    `search/rooms/topic?keyword=${keyword}&filter=${filter}${cursor ? `&cursor=${cursor}` : ''}`,
  );
  return res.data;
};

export const searchRoomsByDm = async (keyword, cursor) => {
  const res = await api.get(
    `search/rooms/dm?keyword=${keyword}${cursor ? `&cursor=${cursor}` : ''}`,
  );
  return res.data;
};

export const searchUsersByRoom = async (keyword, filter, cursor) => {
  const res = await api.get(
    `search/users?keyword=${keyword}&filter=${filter}${cursor ? `&cursor=${cursor}` : ''}`,
  );
  return res.data;
};
