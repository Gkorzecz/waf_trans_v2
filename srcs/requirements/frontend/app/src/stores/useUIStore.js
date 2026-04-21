import { create } from 'zustand';
import { createSelectors } from './createSelectors';

export const useUIStore = createSelectors(
  create((set) => ({
    selectedNavbar: 'rooms',
    selectedRoomTab: 'Joined',
    selectedUserTab: 'Friends',
    roomSearchValue: '',
    usersSearchValue: '',
    chatSearchValue: '',
    desktopProfileActive: false,
    setSelectedNavbar: (value) => set(() => ({ selectedNavbar: value })),
    setDesktopProfileActive: (value) => set(() => ({ desktopProfileActive: value })),
    setselectedRoomTab: (value) => set(() => ({ selectedRoomTab: value })),
    setSelectedUserTab: (value) => set(() => ({ selectedUserTab: value })),
    setRoomSearchValue: (value) => set(() => ({ roomSearchValue: value })),
    setUsersSearchValue: (value) => set(() => ({ usersSearchValue: value })),
    setChatSearchValue: (value) => set(() => ({ chatSearchValue: value })),
  })),
);
