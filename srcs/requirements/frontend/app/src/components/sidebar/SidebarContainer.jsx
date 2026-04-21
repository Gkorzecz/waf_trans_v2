import { useUIStore } from '@/stores/useUIStore';
const SidebarContainer = ({
  border = 'right',
  minWidth,
  children,
  sideBar,
}) => {
  const selectedNavbar = useUIStore.use.selectedNavbar();
  const borderClass = {
    right: 'lg:border-r lg:border-gray-800/50',
    left: 'lg:border-l lg:border-gray-800/50',
  }[border];

  return (
    <div
      className={`${selectedNavbar == sideBar ? 'block' : 'hidden'} flex flex-col h-screen w-full ${borderClass} ${minWidth ?? ''} lg:flex lg:relative  lg:w-auto`}
    >
      {children}
    </div>
  );
};

export default SidebarContainer;
