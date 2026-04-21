import { useSearchParams, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import api from '@/lib/axios';
import { getCurrentUser } from '@/apiCalls/authApi';
import { useAuthStore } from '@/stores/useAuthStore';
import { notify } from '@/utils/notify';

const AuthRedirectPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const [message, setMessage] = useState('');
  const login = useAuthStore.use.login();
  const hasCalled = useRef(false);

  useEffect(() => {
    const handleAuthConnect = async () => {
      try {
        await api.post(`auth/oauth/verify`, {
          code,
        });
        setMessage('Login successful!\n Redirecting to home...');

        const userData = await getCurrentUser();
        const user = {
          ...userData.data,
          status: userData?.data?.status == 'online' ? 'online' : null,
        };
        setTimeout(async () => {
          login(user);
          await notify.show(userData.message);
          navigate('/home');
        }, 2000);
      } catch (error) {
        setMessage(error?.response?.data?.message || 'An error occurred');
      }
    };

    if (!code) {
      setMessage('Invalid Link');
      return;
    }

    if (!hasCalled.current) {
      handleAuthConnect();
      hasCalled.current = true;
    }
  }, [code, navigate]);

  return (
    <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
      <p className="text-center whitespace-pre-line text-sm">{message}</p>
    </div>
  );
};

export default AuthRedirectPage;
