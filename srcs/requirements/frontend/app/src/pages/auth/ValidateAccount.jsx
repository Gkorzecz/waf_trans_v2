import api from '@/lib/axios';
import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';

const ValidateAccount = () => {
  const [searchParams] = useSearchParams();
  const [message, setMessage] = useState('');
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const hasCalled = useRef(false);

  useEffect(() => {
    const handleValidation = async () => {
      try {
        await api.post(`auth/validate`, {
          token,
        });
        setMessage('Account validated successfully!\n Redirecting to login...');
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      } catch (error) {
        setMessage(error?.response?.data?.message || 'An error occurred');
      }
    };

    if (!token) {
      setMessage('Invalid Link');
      return;
    }

    if (!hasCalled.current) {
      handleValidation();
      hasCalled.current = true;
    }
  }, [token, navigate]);

  return (
    <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
      <p className="text-center whitespace-pre-line text-sm">{message}</p>
    </div>
  );
};

export default ValidateAccount;
