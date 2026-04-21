import { useFriendshipHook } from '@/hooks/useFriendshipHook';
import { getAvatarUrl } from '@/utils/avatarUtils';

const FriendshipRequestItem = ({ user }) => {
  const { handleAcceptFriendRequest, handleRejectFriendRequest } = useFriendshipHook();

  return (
    <div className="flex items-center gap-3 mb-3 w-full justify-between border border-primary/30 p-2 rounded-xl bg-gray-800/50">
      <div className="avatar">
        <div className="w-14 rounded-full overflow-hidden">
          <img
            src={getAvatarUrl(user?.senderAvatarUrl)}
            alt={user.senderAvatarUrl}
            className="object-cover w-full h-full"
          />
        </div>
      </div>

      <div className="flex-1">
        <p className="font-medium text-sm mb-2">{user?.senderUsername}</p>
        <div className="flex gap-2 ">
          <button
            className="btn btn-primary bg-linear-to-r from-primary to-purple-600 hover:from-primary/90
         hover:to-purple-600/90 mr-2 text-xs btn-xs lg:text-sm lg:btn-sm"
            onClick={() => handleAcceptFriendRequest(user.friendshipRequestId)}
          >
            Accept
          </button>
          <button
            className="btn btn-error bg-linear-to-r from-error to-red-600 hover:from-error/90
         hover:to-red-600/90 text-xs btn-xs lg:text-sm lg:btn-sm"
            onClick={() => handleRejectFriendRequest(user.friendshipRequestId)}
          >
            Reject
          </button>
        </div>
      </div>
    </div>
  );
};

export default FriendshipRequestItem;
