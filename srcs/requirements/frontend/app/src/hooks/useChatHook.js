const TYPING_THROTTLE_MS = 9000;
import { useCallback, useRef, useEffect } from 'react';
import { socket } from '@/lib/socket';
import { useChatStore } from '@/stores/useChatStore';
import { useUIStore } from '@/stores/useUIStore';
import { notify } from '@/utils/notify';
import { useRoomStore } from '@/stores/useRoomStore';

export const useChatHook = () => {
  const lastTypingEmit = useRef(0);
  const typingTimeoutRef = useRef(null);
  const chatActive = useChatStore.use.chatActive();
  const setUnreadCount = useRoomStore.use.setUnreadCount();

  const handleMessageSubmit = (e) => {
    e.preventDefault();
    try {
      sendMessage(e.target[0].value);
      e.target[0].value = '';
    } catch (error) {
      notify.error(error.response?.data?.message || 'Failed to send message');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.currentTarget.form.requestSubmit();
    }
  };

  const handleChange = () => {
    emitTyping();
  };

  const sendMessage = useCallback(
    (content) => {
      if (!chatActive?.id) return;
      if (!content || content.trim() === '') return;
      socket.emit('send_msg', {
        roomId: chatActive.id,
        content: content.trim(),
      });
    },
    [chatActive?.id],
  );

  const emitTyping = useCallback(() => {
    if (!chatActive?.id) return;

    const now = Date.now();

    if (now - lastTypingEmit.current >= TYPING_THROTTLE_MS) {
      socket.emit('typing', { roomId: chatActive.id, stop: false });
      lastTypingEmit.current = now;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing', { roomId: chatActive.id, stop: true });
    }, 3000);
  }, [chatActive?.id]);

  const markAsRead = useCallback(
    (roomId) => {
      const targetRoom = roomId ?? chatActive?.id;
      if (!targetRoom) return;
      socket.emit('mark_as_read', { roomId: targetRoom });
    },
    [chatActive?.id],
  );

  useEffect(() => {
    if (!chatActive?.id) return;
    markAsRead(chatActive.id);
    setUnreadCount(chatActive.id, 0);
  }, [chatActive?.id]);

  return {
    handleMessageSubmit,
    handleKeyDown,
    handleChange,
  };
};
