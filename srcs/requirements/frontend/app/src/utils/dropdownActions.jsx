import { FaUserAltSlash } from 'react-icons/fa';
import { FaUserPlus } from 'react-icons/fa';
import { MdOutlinePersonAddDisabled } from 'react-icons/md';
import { LuMessageSquareText } from 'react-icons/lu';

export const getUserDropdownActions = (user, handlers, selectedUserTab) => [
  {
    id: 'message',
    label: 'Message',
    icon: <LuMessageSquareText />,
    className:
      'btn-primary bg-linear-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90',
    hidden: selectedUserTab !== 'Friends',
    onClick: () => handlers.handleMessage(user?.roomId, user?.username),
  },
  {
    id: 'friend-request',
    label: 'Friend request',
    icon: <FaUserPlus />,
    className:
      'btn-primary bg-linear-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90',
    hidden: selectedUserTab === 'Friends',
    onClick: () => handlers.handleFriendRequest(user?.id),
  },
  {
    id: 'revoke',
    label: 'Revoke',
    icon: <MdOutlinePersonAddDisabled />,
    className:
      'btn-primary bg-linear-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90',
    hidden: selectedUserTab !== 'Friends',
    onClick: () => handlers.handleRevokeRequest(user?.id, user?.roomId),
  },
  {
    id: 'block',
    label: user.isBlocked ? 'Unblock user' : 'Block user',
    icon: <FaUserAltSlash />,
    className:
      'btn-error bg-linear-to-r from-error to-red-600 hover:from-error/90 hover:to-red-600/90',
    hidden: false,
    onClick: () =>
      user.isBlocked
        ? handlers.handleUnblockUser(user.id)
        : handlers.handleBlockUser(user.id),
  },
];

export const getRoomDropdownActions = (handlers, room) => [
  {
    id: 'message',
    label: 'Message',
    icon: <LuMessageSquareText />,
    className:
      'btn-primary bg-linear-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90',
    hidden: handlers.selectedRoomTab !== 'Joined',
    onClick: () => handlers.handleMessage(room),
  },
  {
    id: 'leave',
    label: 'Leave room',
    icon: <FaUserAltSlash />,
    hidden: room.id === 1,
    className:
      'btn-error bg-linear-to-r from-error to-red-600 hover:from-error/90 hover:to-red-600/90',
    onClick: () => handlers.handleLeaveRoom(room.id),
  },
];
