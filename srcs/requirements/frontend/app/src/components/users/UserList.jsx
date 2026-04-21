import { UserItem } from './UserItem.jsx';
import { useState } from 'react';
import usePaginationHooks from '@/hooks/usePaginationHooks';
import { useUserHook } from '../../hooks/useUserHook.js';

const UserList = () => {
  const { usersData, users, selectedUserTab, fetchUsers, isSearching } =
    useUserHook();
  const [isWaiting, setIsWaiting] = useState();
  const status = selectedUserTab.toLowerCase();
  const { observerTarget } = usePaginationHooks({
    data: usersData,
    filter: selectedUserTab,
    getNewData: fetchUsers,
    setIsWaiting,
  });

  return (
    <div className="flex flex-col gap-4 overflow-y-auto custom-scrollbar flex-1 min-h-0 lg:pb-20 lg:gap-2 ">
      {(users?.length === 0 || !users) &&
        (status === 'friends' ? (
          <p className="text-gray-400 text-sm text-center mt-10">
            {isSearching ? 'No Friends found' : 'No Friend yet, add friends !'}
          </p>
        ) : (
          <p className="text-gray-400 text-sm text-center mt-10">
            {isSearching ? 'No Users found' : 'Search new friends'}
          </p>
        ))}
      {/* <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 px-2">
            {status} - {users?.[status.toLowerCase()]?.length}
          </p> */}
      {users && users?.length == 0 ? null : (
        <div className="flex flex-col gap-3">
          {users?.map((user) => (
            <UserItem key={user.id} user={user} />
          ))}
          {isWaiting && (
            <div className="w-full flex justify-center">
              <span className="loading loading-dots loading-sm text-primary text-3xl text-center"></span>
            </div>
          )}
          <div ref={observerTarget}></div>
        </div>
      )}
    </div>
  );
};

export default UserList;
