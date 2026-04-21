import { useUIStore } from '@/stores/useUIStore';
import SidebarContainer from '../sidebar/SidebarContainer';
import TabBar from '../sidebar/TabBar';
import SidebarPanel from '../sidebar/SidebarPanel';
import UserList from './UserList';
import FriendshipRequestList from './FriendshipRequestList';

export const Users = () => {
  const selectedUserTab = useUIStore.use.selectedUserTab();
  const setSelectedUserTab = useUIStore.use.setSelectedUserTab();
  const setUsersSearchValue = useUIStore.use.setUsersSearchValue();
  const tab = ['Requests', 'Friends', 'Others'];
  const isRequests = selectedUserTab == 'Requests';
  const usersSearchValue = useUIStore.use.usersSearchValue();

  return (
    <SidebarContainer border="left" minWidth="lg:min-w-72" sideBar="users">
      <TabBar
        tabs={tab}
        activeTab={selectedUserTab}
        onTabChange={setSelectedUserTab}
        variant="underline"
      />
      {isRequests ? (
        <FriendshipRequestList />
      ) : (
        <SidebarPanel
          searchPlaceholder={
            selectedUserTab === 'Friends'
              ? 'Search friend...'
              : 'Search user...'
          }
          onSearch={setUsersSearchValue}
          value={usersSearchValue}
          isSearchVisible={!isRequests}
        >
          <UserList />
        </SidebarPanel>
      )}
    </SidebarContainer>
  );
};
