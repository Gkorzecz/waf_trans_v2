import { useEffect } from 'react';
import { socket } from '@/lib/socket';
import { useAuthStore } from '@/stores/useAuthStore';

export const useSocket = () => {
  const isAuthenticated = useAuthStore.use.isAuthenticated();
  useEffect(() => {
    if (!isAuthenticated) return;
    socket.connect();
    return () => {
      if (socket.connected) socket.disconnect();
    };
  }, [isAuthenticated]);

  return {};
};
