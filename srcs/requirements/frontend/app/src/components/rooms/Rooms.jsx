import { useUIStore } from '@/stores/useUIStore';
import SidebarPanel from '../sidebar/SidebarPanel';
import SidebarContainer from '../sidebar/SidebarContainer';
import TabBar from '../sidebar/TabBar';
import RoomList from './RoomList';
import UserProfileBtn from '../profile/UserProfileBtn';
import { modalIds } from '@/utils/modalIds';

const Rooms = () => {
  const selectedRoomTab = useUIStore.use.selectedRoomTab();
  const setselectedRoomTab = useUIStore.use.setselectedRoomTab();
  const setRoomSearchValue = useUIStore.use.setRoomSearchValue();
  const tab = ['Joined', 'Others'];
  return (
    <SidebarContainer border="right" sideBar="rooms">
      <TabBar
        tabs={tab}
        activeTab={selectedRoomTab}
        onTabChange={setselectedRoomTab}
        variant="pill"
      />
      <SidebarPanel
        searchPlaceholder="Search room..."
        onSearch={setRoomSearchValue}
        value={useUIStore.use.roomSearchValue()}
        action={
          <label
            htmlFor={modalIds.createRoomModalId}
            className="btn rounded btn-primary bg-linear-to-r from-primary to-purple-600
      hover:from-primary/90 hover:to-purple-600/90"
          >
            <span className="mr-1">+</span> Create a New Room
          </label>
        }
      >
        <RoomList />
        <UserProfileBtn />
      </SidebarPanel>
    </SidebarContainer>
  );
};

export default Rooms;
