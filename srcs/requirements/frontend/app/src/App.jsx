import { RouterProvider } from 'react-router';
import router from '@/router/Router';
import { ToastContainer } from 'react-toastify';
import { useSocketEvents } from '@/hooks/useSocketEvents';
import { useActivityTracker } from './hooks/useActivityTrackerHook';

const App = () => {
  useSocketEvents();
  useActivityTracker();
  return (
    <>
      <RouterProvider router={router} />
      <ToastContainer autoClose={2000} />
    </>
  );
};

export default App;
