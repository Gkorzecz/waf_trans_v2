import api from '@/lib/axios';

export const getMessages = async (roomId, cursor) => {
  const res = await api.get(
    `room/messages?id=${roomId}${cursor ? `&cursor=${cursor}` : ''}`,
  );

  return res.data;
};

export const searchMessagesByRoom = async (id, keyword, cursor) => {
  const res = await api.get(
    `search/room/messages?id=${id}&keyword=${keyword}${cursor ? `&cursor=${cursor}` : ''}`,
  );
  return res.data;
};
