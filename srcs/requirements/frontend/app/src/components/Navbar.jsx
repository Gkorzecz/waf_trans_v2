import { BsChatRightText } from 'react-icons/bs';
import { HiOutlineSquares2X2 } from 'react-icons/hi2';
import { MdOutlinePeopleAlt } from 'react-icons/md';
import { useAuthStore } from '@/stores/useAuthStore';
import { getAvatarUrl } from '@/utils/avatarUtils';
import { useUIStore } from '@/stores/useUIStore';
const Navbar = () => {
  const user = useAuthStore.use.user();
  const selectedNavbar = useUIStore.use.selectedNavbar();
  const setSelectedNavbar = useUIStore.use.setSelectedNavbar();
  const datas = [
    {
      logo: HiOutlineSquares2X2,
      title: 'Rooms',
    },
    {
      logo: BsChatRightText,
      title: 'Chat',
    },
    {
      logo: MdOutlinePeopleAlt,
      title: 'Users',
    },
    {
      logo: (
        <div className="avatar">
          <div className="w-8 rounded-full">
            <img src={getAvatarUrl(user?.avatarUrl)} />
          </div>
        </div>
      ),
      title: 'Profile',
    },
  ];
  // glass rounded-tl-2xl rounded-tr-2xl p-0 border-0 flex justify-around
  return (
    <div className="dock dock-xl lg:hidden ">
      {datas.map((data, index) => (
        <button
          key={index}
          className={`${selectedNavbar == data.title.toLowerCase() ? 'dock-active text-primary' : ''}`}
          onClick={() => setSelectedNavbar(data.title.toLowerCase())}
        >
          {data.title == 'Profile' ? (
            data.logo
          ) : (
            <data.logo className="text-2xl mb-0.5" />
          )}
          <span className="dock-label">{data.title}</span>
        </button>
      ))}
    </div>
  );
};

export default Navbar;
