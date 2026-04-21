import { use, useEffect, useRef } from 'react';
import { socket } from '@/lib/socket';
import { useAuthStore } from '@/stores/useAuthStore';
import { useRoomStore } from '@/stores/useRoomStore';
import { useChatStore } from '@/stores/useChatStore';
import { notify } from '@/utils/notify';
import { useUsersStore } from '@/stores/useUsersStore';
import { useUIStore } from '@/stores/useUIStore';

export const useSocketEvents = () => {
  const typingTimers = useRef({});
  // const roomStatus = useUIStore.use.selectedRoomTab();
  // const selectedUserTab = useUIStore.use.selectedUserTab();
  // const chatActive = useChatStore.use.chatActive();

  useEffect(() => {
    const handlePresence = ({ id, status }) => {
      const freshUser = useAuthStore.getState().user;
      if (freshUser?.id === id) {
        useAuthStore.setState({ user: { ...freshUser, status } });
        return;
      }
      useUsersStore.setState((state) => {
        if (!state.users?.friends) return state;
        return {
          users: {
            ...state.users,
            friends: state.users.friends.map((u) =>
              u.id === id ? { ...u, status } : u,
            ),
          },
        };
      });
    };

    const removeTypingUser = (roomId, userId) => {
      useRoomStore.setState((state) => {
        const currentTypingUsers = state.typingUsers?.[roomId] || [];
        return {
          typingUsers: {
            ...(state.typingUsers ?? {}),
            [roomId]: currentTypingUsers.filter((u) => u.userId !== userId),
          },
        };
      });
    };

    const stopTypingUser = (roomId, userId, username) => {
      const timerKey = `${roomId}:${userId}`;
      if (typingTimers.current[timerKey]) {
        clearTimeout(typingTimers.current[timerKey]);
        delete typingTimers.current[timerKey];
      }
      removeTypingUser(roomId, userId);
    };

    const handleNewMsg = (payload) => {
      const activeRoomId = useChatStore.getState().chatActive?.id;
      const currentUser = useAuthStore.getState().user;

      const typingUsers =
        useRoomStore.getState().typingUsers?.[payload.roomId] || [];
      const sender = typingUsers.find(
        (u) => String(u.userId) === String(payload.senderId),
      );
      if (sender) {
        stopTypingUser(payload.roomId, sender.userId, sender.username);
      }

      if (String(payload.roomId) === String(activeRoomId)) {
        useChatStore.setState((state) => {
          const existing = state.chat?.messages ?? [];
          const alreadyExists = existing.some((m) => m.id === payload.id);
          if (alreadyExists) return state;
          return {
            chat: {
              ...state.chat,
              messages: [...existing, payload],
            },
          };
        });

        if (String(payload.senderId) !== String(currentUser?.userId)) {
          socket.emit('mark_as_read', { roomId: payload.roomId });
          useRoomStore.getState().setUnreadCount(payload.roomId, false);
        }
      } else {
        if (String(payload.senderId) !== String(currentUser?.userId)) {
          useRoomStore.getState().setUnreadCount(payload.roomId, true);
        }
      }
      // if (String(payload.senderId) !== String(currentUser?.userId))
      //   notify.show(
      //     `${payload.username}: ${payload.content.length > 20 ? payload.content.slice(0, 20) + '...' : payload.content}`,
      //   );
    };

    const handleTyping = ({ roomId, userId, username, avatarUrl }) => {
      useRoomStore.setState((state) => {
        const currentTypingUsers = state.typingUsers?.[roomId] || [];
        if (currentTypingUsers.some((u) => u.userId === userId)) {
          return state;
        }
        return {
          typingUsers: {
            ...(state.typingUsers ?? {}),
            [roomId]: [
              ...currentTypingUsers,
              { userId, username, avatarUrl, timestamp: Date.now() },
            ],
          },
        };
      });

      const timerKey = `${roomId}:${userId}`;
      if (typingTimers.current[timerKey]) {
        clearTimeout(typingTimers.current[timerKey]);
      }
      typingTimers.current[timerKey] = setTimeout(() => {
        stopTypingUser(roomId, userId, username);
      }, 9000);
    };

    const handleLastReadUpdated = ({ roomId }) => {
      useRoomStore.getState().setUnreadCount(roomId, 0);
    };

    // const handleLeaveRoom = ({ roomId }) => {
    //   if (roomStatus !== 'Others') return;
    //   useRoomStore.getState().deleteRoom(roomId)
    //   useChatStore.setState(({ chatActive }) => {
    //     if (String(chatActive?.id) === String(roomId)) {
    //       return { chatActive: null, chat: null };
    //     }
    //     return {};
    //   });
    // };

    const handleNotification = (data) => {
      notify.show(data.message);
    };

    const handleUserUpdate = (updatedUser) => {
      const currentUser = useAuthStore.getState().user;
      if (String(currentUser?.id) === String(updatedUser.id)) return;
      useUsersStore.getState().updateUser({
        id: updatedUser.id,
        username: updatedUser.username,
        avatarUrl: updatedUser.avatarUrl,
      });
    };

    const handleRemoveRoom = ({ roomId }) => {
      if (roomId === useChatStore.getState().chatActive?.id) {
        useChatStore.getState().setChatActive(null);
      }
      useRoomStore.getState().deleteRoom(roomId);
    };

    const handleFriendshipRequestRemoved = ({ requestId, senderId }) => {
      const currentUser = useAuthStore.getState().user;
      if (String(currentUser?.id) === String(senderId)) return;
      useUsersStore.getState().deleteFriendRequestById(requestId);
    };

    const handleRemoveUser = ({ userId }) => {
      const currentUser = useAuthStore.getState().user;
      if (String(currentUser?.id) === String(userId)) return;
      if (useUIStore.getState().selectedUserTab.toLowerCase() === 'friends') {
        useUsersStore.getState().deleteOneUser(userId, 'friends');
      }
    };

    const handleFriendshipAccepted = ({ friend }) => {
      notify.show(`${friend.username} accepted your friend request`);
      if (useUIStore.getState().selectedUserTab.toLowerCase() === 'others') {
        useUsersStore.getState().deleteOneUser(friend.id, 'others');
      }
      if (useUIStore.getState().selectedUserTab.toLowerCase() === 'friends') {
        useUsersStore.getState().addOneUser(friend, 'friends');
      }

      // add user to friend list
    };

    const handleFriendshipRequest = ({
      friendshipRequestId,
      senderId,
      senderUsername,
    }) => {
      notify.show(`${senderUsername} sent you a friend request`);
      if (useUIStore.getState().selectedUserTab.toLowerCase() === 'requests') {
        useUsersStore.getState().addFriendRequest({
          friendshipRequestId,
          senderUsername,
          // senderAvatarUrl: 'default.png',
        });
      }
    };

    const handleRemoveUserNRooms = ({ userId, roomIds }) => {
      const currentUser = useAuthStore.getState().user;
      if (String(currentUser?.id) === String(userId)) return;
      useUsersStore.getState().deleteOneUser(userId, 'others');
      for (const roomId of roomIds) {
        handleRemoveRoom({ roomId });
      }
    };

    const handleRoomMemberCountUpdated = ({ roomId, connectedCount }) => {
      useRoomStore.getState().updateRoomMemberCount(roomId, connectedCount);
      const activeRoom = useChatStore.getState().chatActive;
      if (activeRoom && activeRoom.id === roomId) {
        useChatStore
          .getState()
          .setChatActive({ ...activeRoom, connectedCount });
      }
    };

    socket.on('presence', handlePresence);
    socket.on('new_msg', handleNewMsg);
    socket.on('typing', handleTyping);
    socket.on('last_read_updated', handleLastReadUpdated);
    // socket.on('remove_room', handleLeaveRoom);
    socket.on('notification', handleNotification);
    socket.on('update_user', handleUserUpdate);
    socket.on('remove_room', handleRemoveRoom);
    socket.on('remove_user_n_rooms', handleRemoveUserNRooms);
    socket.on('friendship_requested', handleFriendshipRequest);
    socket.on('friendship_accepted', handleFriendshipAccepted);
    socket.on('remove_user', handleRemoveUser);
    socket.on('friendship_request_removed', handleFriendshipRequestRemoved);
    socket.on('update_room_member_count', handleRoomMemberCountUpdated);
    return () => {
      socket.off('presence', handlePresence);
      socket.off('new_msg', handleNewMsg);
      socket.off('typing', handleTyping);
      socket.off('last_read_updated', handleLastReadUpdated);
      // socket.off('remove_room', handleLeaveRoom);
      socket.off('notification', handleNotification);
      socket.off('update_user', handleUserUpdate);
      socket.off('remove_room', handleRemoveRoom);
      socket.off('remove_user_n_rooms', handleRemoveUserNRooms);
      socket.off('friendship_requested', handleFriendshipRequest);
      socket.off('friendship_accepted', handleFriendshipAccepted);
      socket.off('remove_user', handleRemoveUser);
      socket.off('friendship_request_removed', handleFriendshipRequestRemoved);
      socket.off('update_room_member_count', handleRoomMemberCountUpdated);
      Object.values(typingTimers.current).forEach(clearTimeout);
      typingTimers.current = {};
    };
  }, []);
};

// {
//     "id": "8",
//     "username": "kcisse",
//     "email": "azerty@gmail.com",
//     "avatarUrl": "019d633a-10e6-7ef2-af76-eb3545252f6c.jpg",
//     "isBlocked": false,
//     "status": "online",
//     "roomId": 16,
//     "unreadCount": 0
// }
