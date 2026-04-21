import { IoMdSettings } from 'react-icons/io';
// import Profile from './Profile';
import { GrSettingsOption } from 'react-icons/gr';
import { useAuthStore } from '@/stores/useAuthStore';
import { getAvatarUrl } from '@/utils/avatarUtils';
import { useUIStore } from '../../stores/useUIStore';

const UserProfileBtn = () => {
  const user = useAuthStore.use.user();
  const setDesktopProfileActive = useUIStore.use.setDesktopProfileActive();
  const statusStyles = {
    online: { dot: 'bg-green-400', text: 'text-green-400' },
    away: { dot: 'bg-yellow-400', text: 'text-yellow-400' },
    offline: { dot: 'bg-gray-500', text: 'text-gray-500' },
    stateless: { dot: 'bg-gray-500', text: 'text-gray-500' },
  };

  const currentStyle = statusStyles[user.status] || statusStyles.offline;
  return (
    <div
      onClick={() => setDesktopProfileActive(true)}
      className="hidden w-full p-3 border-t border-gray-800/50 lg:block lg:absolute bottom-0 left-0"
    >
      <div className="glass rounded-xl p-3 cursor-pointer hover-lift">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-linear-to-br from-primary to-purple-600 ring-2 ring-gray-900 ring-offset-2 ring-offset-gray-900">
                <div className="avatar">
                  <div className="w-10 rounded-full flex relative">
                    <img src={getAvatarUrl(user?.avatarUrl)} />
                  </div>
                </div>
              </div>
              <div
                className={`absolute bottom-0 right-0 w-3 h-3 rounded-full status-dot ${currentStyle.dot}`}
              ></div>
            </div>
            <div>
              <p className="font-semibold text-sm">{user?.username}</p>
              <p className={`text-xs ${currentStyle.text}`}>
                {user?.status == 'stateless' ? 'invisible' : user?.status}
              </p>
            </div>
          </div>
          <GrSettingsOption className="text-xl text-gray-400" />
        </div>
      </div>
    </div>
  );
};

export default UserProfileBtn;
