import { create } from 'zustand';
import { createSelectors } from './createSelectors';

export const useRoomStore = createSelectors(
  create((set) => ({
    roomsData: null,
    searchRoomData: null,
    typingUsers: null,
    roomToJoin: null,

    setRoomsData: (data) => set(() => ({ roomsData: data })),
    setSearchRoomData: (data) => set(() => ({ searchRoomData: data })),
    setRoomToJoin: (roomToJoin) => set({ roomToJoin }),
    updateRoomMemberCount: (roomId, connectedCount) =>
      set((state) => {
        const updateCount = (rooms) =>
          rooms.map((r) =>
            String(r.id) === String(roomId) ? { ...r, connectedCount } : r,
          );

        return {
          roomsData: state.roomsData?.rooms
            ? { ...state.roomsData, rooms: updateCount(state.roomsData.rooms) }
            : state.roomsData,
          searchRoomData: state.searchRoomData?.rooms
            ? {
                ...state.searchRoomData,
                rooms: updateCount(state.searchRoomData.rooms),
              }
            : state.searchRoomData,
        };
      }),
    setUnreadCount: (roomId, bool) =>
      set((state) => {
        if (!state.roomsData?.rooms) return state;
        return {
          roomsData: {
            ...state.roomsData,
            rooms: state.roomsData.rooms.map((r) =>
              String(r.id) === String(roomId)
                ? {
                    ...r,
                    unreadCount: bool ? (r.unreadCount ?? 0) + 1 : 0,
                  }
                : r,
            ),
          },
        };
      }),
    deleteRoom: (roomId) =>
      set((state) => {
        const filter = (rooms) =>
          rooms.filter((r) => String(r.id) !== String(roomId));

        return {
          roomsData: state.roomsData?.rooms
            ? { ...state.roomsData, rooms: filter(state.roomsData.rooms) }
            : state.roomsData,
          searchRoomData: state.searchRoomData?.rooms
            ? {
                ...state.searchRoomData,
                rooms: filter(state.searchRoomData.rooms),
              }
            : state.searchRoomData,
        };
      }),
  })),
);
