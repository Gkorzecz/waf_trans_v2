import { getAvatarUrl } from '@/utils/avatarUtils';
import UserDropdown from '../ui/dropdown/UserDropdown';
import { useUserActionsHook } from '@/hooks/useUserActionsHook';

export const UserItem = ({ user }) => {
  const statusStyles = {
    online: { dot: 'bg-green-400', text: 'text-green-400' },
    away: { dot: 'bg-yellow-400', text: 'text-yellow-400' },
    offline: { dot: 'bg-gray-500', text: 'text-gray-500' },
  };
  const handlers = useUserActionsHook();
  const currentStyle = statusStyles[user.status] || statusStyles.offline;
  return (
    <UserDropdown user={user} handlers={handlers}>
      <div className={`flex items-center gap-3 p-2`}>
        <div className="relative">
          <div className="avatar">
            <div className="w-10 rounded-full overflow-hidden">
              <img
                src={getAvatarUrl(user?.avatarUrl)}
                alt={user.username}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {handlers.selectedUserTab === 'Friends' && (
            <div
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-gray-900 ${currentStyle.dot}`}
            ></div>
          )}
        </div>

        <div className="flex-1">
          <p className="font-medium text-sm">{user.username}</p>
          {!user.isBlocked && handlers.selectedUserTab === 'Friends' && (
            <p className={`text-xs ${currentStyle.text}`}>{user.status}</p>
          )}
          {user.isBlocked && <p className={`text-xs text-red-500`}>Blocked</p>}
        </div>
      </div>
    </UserDropdown>
  );
};
