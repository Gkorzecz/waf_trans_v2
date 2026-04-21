import { createBrowserRouter, Outlet, Navigate } from 'react-router-dom';

import Login from '@/pages/auth/Login';
import Home from '@/pages/Home';
import Signup from '@/pages/auth/Signup';
import NotFound from './NotFound';
import ForgetPassword from '@/pages/auth/ForgetPassword';
import ResetPassword from '@/pages/auth/ResetPassword';
import Terms from '@/pages/Terms';
import ValidateAccount from '@/pages/auth/ValidateAccount';
import { useAuthStore } from '@/stores/useAuthStore';
import AuthRedirectPage from '../pages/auth/AuthRedirectPage';

const useAuth = () => {
  const isAuthenticated = useAuthStore.use.isAuthenticated();
  const user = useAuthStore.use.user();

  return isAuthenticated && user !== null;
};

const GuestRoutes = () => {
  const isAuth = useAuth();
  return isAuth ? <Navigate to="/home" replace /> : <Outlet />;
};

const PrivateRoutes = () => {
  const isAuth = useAuth();
  return isAuth ? <Outlet /> : <Navigate to="/login" replace />;
};

const router = createBrowserRouter([
  {
    element: <GuestRoutes />,
    children: [
      { path: '/login', element: <Login /> },
      { path: '/signup', element: <Signup /> },
      { path: '/forget-password', element: <ForgetPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/validateaccount', element: <ValidateAccount /> },
      { path: '/auth-redirect', element: <AuthRedirectPage /> },
    ],
  },
  {
    element: <PrivateRoutes />,
    children: [
      { path: '/', element: <Navigate to="/home" replace /> },
      { path: '/home', element: <Home /> },
    ],
  },
  { path: '/terms', element: <Terms /> },
  { path: '*', element: <NotFound /> },
]);

export default router;
