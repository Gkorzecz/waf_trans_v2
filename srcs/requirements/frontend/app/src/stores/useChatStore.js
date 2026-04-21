import { create } from 'zustand';
import { createSelectors } from './createSelectors';
import { useUIStore } from './useUIStore';

export const useChatStore = createSelectors(
  create((set) => ({
    chat: null,
    chatActive: null,
    typingUsers: null,
    setMessages: (chat) => set({ chat }),
    setChatActive: (chatActive) => {
      useUIStore.getState().setDesktopProfileActive(false);
      set({ chatActive });
    },
    setTypingUsers: (typingUsers) => set({ typingUsers }),
  })),
);
