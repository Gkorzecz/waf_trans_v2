import { create } from 'zustand';
import { createSelectors } from './createSelectors';
import { useUIStore } from '@/stores/useUIStore';

export const useUsersStore = createSelectors(
  create((set) => ({
    users: null,
    searchUserData: null,
    friendshipsRequestsData: null,

    setUsers: (users) => set({ users }),
    setSearchUserData: (searchUserData) => set({ searchUserData }),
    setFriendshipsRequests: (data) => set({ friendshipsRequestsData: data }),

    addFriendRequest: (newRequest) =>
      set((state) => {
        if (!state.friendshipsRequestsData) {
          return {
            friendshipsRequestsData: { friendshipRequests: [newRequest] },
          };
        }
        return {
          friendshipsRequestsData: {
            friendshipRequests: [
              ...state.friendshipsRequestsData.friendshipRequests,
              newRequest,
            ],
          },
        };
      }),

    deleteFriendRequest: (requestId) =>
      set((state) => {
        if (!state.friendshipsRequestsData) return state;
        return {
          friendshipsRequestsData: {
            ...state.friendshipsRequestsData,
            friendshipRequests:
              state.friendshipsRequestsData.friendshipRequests.filter(
                (req) => req.friendshipRequestId !== requestId,
              ),
          },
        };
      }),

    addOneUser: (newUser, category) =>
      set((state) => {
        if (!['friends', 'others'].includes(category)) return state;
        if (!state.users) return state;
        const userToChange =
          category === 'friends' ? 'users' : 'searchUserData';
        return {
          [userToChange]: {
            ...state[userToChange],
            [category]: [...(state[userToChange][category] || []), newUser],
          },
        };
      }),

    deleteOneUser: (userId, category) =>
      set((state) => {
        if (!['friends', 'others'].includes(category)) return state;
        const userToDelete =
          category === 'friends' ? 'users' : 'searchUserData';
        const filterUsers = state[userToDelete][category].filter(
          (r) => String(r.id) !== String(userId),
        );
        return {
          [userToDelete]: {
            ...state[userToDelete],
            [category]: filterUsers,
          },
        };
      }),

    updateBlockStatus: (userId, isBlocked) =>
      set((state) => {
        const filterUser = (obj) => {
          if (!obj) return obj;
          const updated = {};
          for (const [key, value] of Object.entries(obj)) {
            updated[key] = Array.isArray(value)
              ? value.map((u) => (u.id === userId ? { ...u, isBlocked } : u))
              : value;
          }
          return updated;
        };
        return {
          users: filterUser(state.users),
          searchUserData: filterUser(state.searchUserData),
        };
      }),

    updateUser: (updatedUser) =>
      set((state) => {
        if (!state.users) return state;
        const updatedUsers = {};
        for (const [key, value] of Object.entries(state.users)) {
          updatedUsers[key] = Array.isArray(value)
            ? value.map((u) =>
                u.id === updatedUser.id ? { ...u, ...updatedUser } : u,
              )
            : value;
        }
        return { users: updatedUsers };
      }),

    deleteFriendRequestById: (requestId) =>
      set((state) => {
        if (!state.friendshipsRequestsData) return state;
        return {
          friendshipsRequestsData:
            state.friendshipsRequestsData.friendshipRequests.filter(
              (req) => req.friendshipRequestId !== requestId,
            ),
        };
      }),
    deleteFriendRequestByUsername: (username) =>
      set((state) => {
        if (!state.friendshipsRequestsData) return state;
        return {
          friendshipsRequestsData:
            state.friendshipsRequestsData.friendshipRequests.filter(
              (req) => req.senderUsername !== username,
            ),
        };
      }),
  })),
);
