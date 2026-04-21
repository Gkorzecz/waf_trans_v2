import { useEffect } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { socket } from '@/lib/socket';

export const useActivityTracker = () => {
  useEffect(() => {
    const lastActivityRef = { current: null };

    const setOnline = () => {
      const { user } = useAuthStore.getState();
      if (!user || user.status === 'stateless') return;
      if (!socket?.connected) return;

      const now = Date.now();
      if (
        lastActivityRef.current &&
        now - lastActivityRef.current < 10000 &&
        user.status !== 'online'
      )
        return;

      lastActivityRef.current = now;
      socket.emit('mouse_move');
    };

    window.addEventListener('mousemove', setOnline);
    window.addEventListener('keydown', setOnline);

    return () => {
      window.removeEventListener('mousemove', setOnline);
      window.removeEventListener('keydown', setOnline);
    };
  }, [socket]);
};
