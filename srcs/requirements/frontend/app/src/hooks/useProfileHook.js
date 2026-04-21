import { socket } from '@/lib/socket';
import { notify } from '@/utils/notify';
import api from '@/lib/axios';
import { useUIStore } from '@/stores/useUIStore';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  exportProfile,
  generateAPiKey,
  updateProfile,
} from '../apiCalls/authApi';
export const useProfileHook = () => {
  const user = useAuthStore.use.user();
  const logout = useAuthStore.use.logout();
  const updateUser = useAuthStore.use.updateUser();

  const handleLogout = async () => {
    try {
      const res = await api.post(`user/signout`);
      notify.show(res.data.message);
      socket.disconnect();
      logout();
    } catch (error) {
      notify.error(
        error.response.data.message || 'An error occurred while logging out.',
      );
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await api.put(`user/anonymize`, {
        anonymize: true,
      });
      notify.show('Your account has been deleted. We are sorry to see you go!');
      socket.disconnect();
      logout();
    } catch (error) {
      notify.error(
        error.response.data.message ||
          'An error occurred while deleting your account.',
      );
    }
  };

  const handleExportProfile = (format) => async (event) => {
    try {
      const res = await exportProfile(format);

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${user.username}_data.${format}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify.show('Profile data exported successfully');
    } catch (error) {
      notify.error('An error occurred while exporting your profile data.');
    }
  };

  const handletwoFAChange = async (e) => {
    e.preventDefault();
    const isChecked = e.target.checked;
    try {
      const res = await updateProfile({
        ...user,
        twoFA: isChecked,
      });
      notify.show(
        `Two-factor authentication ${isChecked ? 'enabled' : 'disabled'} successfully`,
      );
      updateUser({ ...user, twoFA: isChecked });
    } catch (error) {
      notify.error(
        error.response.data.message ||
          'An error occurred while updating two-factor authentication.',
      );
    }
  };

  const handleGenerateAPiKey = async (bool) => {
    try {
      const res = await generateAPiKey(bool);
      useAuthStore.getState().updateApiKey(res.data?.apiKey);
      notify.show(
        !bool ? 'API key generated successfully' : 'API key reset successfully',
      );
    } catch (error) {
      notify.error(
        error.response.data.message ||
          'An error occurred while generating API key.',
      );
    }
  };

  const handleCopyApiKey = () => {
    try {
      navigator.clipboard.writeText(user.apiKey);
      notify.show('API key copied to clipboard');
    } catch (error) {
      notify.error('Failed to copy API key to clipboard');
    }
  };

  return {
    user,
    handleLogout,
    handleDeleteAccount,
    handleExportProfile,
    handletwoFAChange,
    handleGenerateAPiKey,
    handleCopyApiKey,
  };
};
