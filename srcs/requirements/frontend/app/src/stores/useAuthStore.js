import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createSelectors } from './createSelectors';
import { useChatStore } from './useChatStore';
import { useUIStore } from './useUIStore';

export const useAuthStore = createSelectors(
  create(
    persist(
      (set) => ({
        isAuthenticated: false,
        user: null,
        login: (user) =>
          set(() => ({
            isAuthenticated: true,
            user: user,
          })),
        logout: () => {
          useChatStore.getState().setChatActive(null);
          useUIStore.getState().setDesktopProfileActive(false);
          set(() => ({
            isAuthenticated: false,
            user: null,
          }));
        },
        updateUser: (user) => set(() => ({ user: user })),
        updateUsername: (username) =>
          set((state) => ({ user: { ...state.user, username } })),
        updateAvatarUrl: (avatarUrl) =>
          set((state) => ({ user: { ...state.user, avatarUrl } })),
        updateTwoFactorEnabled: (twoFactorEnabled) =>
          set((state) => ({ user: { ...state.user, twoFactorEnabled } })),
        updateApiKey: (apiKey) =>
          set((state) => ({ user: { ...state.user, apiKey } })),
      }),
      {
        name: 'isAuth',
        partialize: (state) => ({
          isAuthenticated: state.isAuthenticated,
          user: state.user ? { ...state.user, status: undefined } : null,
        }),
        merge: (persistedState, currentState) => ({
          ...currentState,
          ...persistedState,
          user: persistedState.user
            ? { ...persistedState.user, status: 'online' }
            : null,
        }),
      },
    ),
  ),
);
