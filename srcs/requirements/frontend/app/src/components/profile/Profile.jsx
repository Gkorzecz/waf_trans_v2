import { useUIStore } from '@/stores/useUIStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileHook } from '../../hooks/useProfileHook';
import { IoReturnDownBackSharp } from 'react-icons/io5';
import { MdOutlineContentCopy } from 'react-icons/md';
import { modalIds } from '@/utils/modalIds';
import AvatarProfile from './AvatarProfile';
import { socket } from '@/lib/socket';
import { notify } from '../../utils/notify';

const Profile = () => {
  const selectedNavbar = useUIStore.use.selectedNavbar();
  const user = useAuthStore.use.user();
  const handler = useProfileHook();
  const desktopProfileActive = useUIStore.use.desktopProfileActive();

  const profileItems = [
    { text: 'E-mail', disabled: true, value: user.email },
    {
      text: 'Username',
      disabled: false,
      value: user.username,
      modalId: modalIds.usernameFormModalId,
    },
    {
      text: 'Password',
      disabled: false,
      value: null,
      modalId: modalIds.passwordFormModalId,
    },
  ];

  const handleDoNotDisturbChange = () => {
    try {
      const newStatus = user?.status === 'stateless' ? false : true;
      socket.emit('do_not_disturb', { doNotDisturb: newStatus });
    } catch (error) {
      notify.error('Failed to change do not disturb status');
    }
  };

  return (
    <div
      className={`${selectedNavbar === 'profile' ? 'flex' : 'hidden'} w-full flex-col pb-20 h-screen lg:pb-2 lg:${desktopProfileActive ? 'flex' : 'hidden'} overflow-auto custom-scrollbar`}
    >
      <div className="flex flex-col mt-10 gap-14 px-14">
        <div className="hidden lg:block">
          <button
            className="btn rounded btn-md bg-linear-to-r from-primary to-purple-600
       hover:to-purple-600/90 p-4 flex items-center gap-2"
            onClick={() => useUIStore.setState({ desktopProfileActive: false })}
          >
            <IoReturnDownBackSharp className="text-lg" /> Back
          </button>
        </div>
        <div className="self-center lg:self-start space-y-4">
          <AvatarProfile />
          <p className="text-xl text-center">{user.username}</p>
        </div>
      </div>
      <div className="flex flex-col p-4 gap-6 md:px-14 lg:p-14">
        <div className="flex justify-between items-center">
          <p className="text-sm font-bold">
            Do not disturb{' '}
            <span className="text-xs font-normal">
              (you will appear offline)
            </span>
          </p>
          <input
            type="checkbox"
            checked={user?.status === 'stateless'}
            onChange={handleDoNotDisturbChange}
            className="toggle toggle-primary"
          />
        </div>
        {profileItems.map((item) => (
          <div key={item.text}>
            <p className="text-sm font-bold">{item.text}</p>
            <div className="flex justify-between items-center">
              <p className="text-sm text-gray-300">
                {item.value ? item.value : '*'.repeat(16)}
              </p>
              <div className="modal-action">
                <label
                  htmlFor={item?.modalId}
                  className="btn px-4 py-2 bg-linear-to-br from-bg-base-300 to-black-600 hover-lift transition-all ease-in-out w-full"
                  disabled={item.disabled}
                >
                  Modify
                </label>
              </div>
            </div>
          </div>
        ))}
        <div className="flex justify-between items-baseline">
          <p className="text-sm font-bold">Two factor authentication</p>
          <input
            type="checkbox"
            onChange={handler.handletwoFAChange}
            checked={user?.twoFA}
            className="toggle toggle-primary"
          />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-bold">Generate API key</p>
          <div className="flex gap-1 mt-2">
            <input
              type="text"
              value={user.apiKey || ''}
              placeholder="No API Key generated yet"
              className={`px-4 border ${user.apiKey ? 'border-primary' : 'border-gray-600'} w-full lg:w-140 text-sm outline-hidden`}
              disabled
            />
            <button
              className="btn btn-primary rounded"
              disabled={!user.apiKey}
              onClick={handler.handleCopyApiKey}
            >
              <MdOutlineContentCopy className="text-sm" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              className="btn rounded px-4 py-2 bg-linear-to-br from-primary to-purple-600 lg:w-40 hover-lift transition-all ease-in-out"
              onClick={() => handler.handleGenerateAPiKey(false)}
            >
              Generate
            </button>
            <button
              className="btn rounded px-4 py-2 bg-linear-to-br from-error to-red-600/80 lg:w-40 hover-lift transition-all ease-in-out"
              onClick={() => handler.handleGenerateAPiKey(true)}
            >
              Reset
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-bold">Export profile</p>
          <div className="space-x-2">
            <button
              className="btn rounded px-4 py-2 bg-linear-to-br from-primary to-purple-600 lg:w-40 hover-lift transition-all ease-in-out"
              onClick={handler.handleExportProfile('json')}
            >
              Export in JSON
            </button>
            <button
              className="btn rounded px-4 py-2 bg-linear-to-br from-primary to-purple-600 lg:w-40 hover-lift transition-all ease-in-out"
              onClick={handler.handleExportProfile('csv')}
            >
              Export in CSV
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-bold">Logout</p>
          <button
            className="btn bg-linear-to-r from-error to-red-600/80 rounded
      hover:from-error/90 hover-lift transition-all ease-in-out lg:w-40 "
            onClick={handler.handleLogout}
          >
            Logout
          </button>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-bold">Delete Account</p>
          <p className="text-xs text-gray-300 pb-2">
            <span className="font-bold">
              Are you sure you want to delete your account?{' '}
            </span>
            This action is permanent and cannot be undone. You will lose access
            to all your data.
          </p>
          <button
            className="btn btn-outline rounded w-40  text-red-600 hover-lift hover:bg-red-600/90 hover:text-gray-300 transition-all ease-in-out"
            onClick={handler.handleDeleteAccount}
          >
            DELETE ACCOUNT
          </button>
        </div>
      </div>
    </div>
  );
};

export default Profile;
