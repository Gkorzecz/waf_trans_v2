import AuthLayout from '@/layout/AuthLayout';
import LoginForm from '@/components/auth/LoginForm';
import TwoFAPage from '@/components/auth/TwoFAPage';
import { useState } from 'react';
const Login = () => {
  const [is2FARequired, setIs2FARequired] = useState(false);
  return (
    <AuthLayout>
      {is2FARequired ? (
        <TwoFAPage setIs2FARequired={setIs2FARequired}/>
      ) : (
        <LoginForm setIs2FARequired={setIs2FARequired} />
      )}
    </AuthLayout>
  );
};

export default Login;
