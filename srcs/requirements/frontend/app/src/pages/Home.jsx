import ChatRoom from '@/components/chat/ChatRoom';
import Navbar from '@/components/Navbar';
import Rooms from '@/components/rooms/Rooms';
import { Users } from '@/components/users/Users';
import { useSocket } from '@/hooks/useSocket';
import Modals from '../components/modals/Modals';
import Profile from '../components/profile/Profile';
import { useUsersStore } from '../stores/useUsersStore';
import { useAuthStore } from '../stores/useAuthStore';
import { getCurrentUser } from '@/apiCalls/authApi';
import { useEffect } from 'react';
import { notify } from '@/utils/notify';
const Home = () => {
  useSocket();
  const user = useAuthStore.use.user();

  useEffect(() => {
    const handleAuthConnect = async () => {
      try {
        const userData = await getCurrentUser();
        const user = {
          ...userData.data,
          status: userData?.data?.status == 'online' ? 'online' : null,
        };
        login(user);
        notify.show(res.message);
      } catch (error) {
        setMessage(error?.response?.data?.message || 'An error occurred');
      }
    };

    if (!user) {
      handleAuthConnect();
    }
  }, [user]);

  return (
    <div className="h-screen flex flex-col  bg-gray-900 relative">
      <Modals />
      <div className="flex">
        <Rooms />
        <ChatRoom />
        <Profile />
        <Users />
      </div>
      <Navbar />
    </div>
  );
};

export default Home;
