import { notify } from '../../utils/notify';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, twoFAVerification } from '../../apiCalls/authApi';

const TwoFAPage = ({ setIs2FARequired }) => {
  const navigate = useNavigate();
  const login = useAuthStore.use.login();
  const handleTwoFAVerification = async (e) => {
    e.preventDefault();
    const code = e.target[0].value.trim();
    try {
      if (code === '') {
        notify.error('Please enter the 2FA code sent to your email.');
        return;
      }
      const res = await twoFAVerification(code);

      const userData = await getCurrentUser();

      const user = {
        ...userData.data,
        status: userData?.data?.status == 'online' ? 'online' : null,
      };
      login(user);
      notify.show(res.message);
      navigate('/home');
    } catch (error) {
      notify.error('Invalid 2FA code. Please try again.');
      setIs2FARequired(true);
    }
  };

  return (
    <div className="text-center">
      <p className="text-lg font-semibold mb-4">Two-Factor Authentication</p>
      <p className="text-gray-600 mb-6">
        Please enter the code sent to your email.
      </p>
      <form onSubmit={handleTwoFAVerification}>
        <input type="text" className="input input-bordered w-full max-w-xs" />
        <button
          type="submit"
          className="btn btn-primary bg-linear-to-r from-primary to-purple-600 hover:from-primary/90
         hover:to-purple-600/90 mt-4 w-full max-w-xs"
        >
          Verify
        </button>
      </form>
    </div>
  );
};

export default TwoFAPage;
