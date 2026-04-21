import { useUIStore } from '@/stores/useUIStore';
import { useEffect, useState } from 'react';
import { useFriendshipHook } from '@/hooks/useFriendshipHook';
import { useChatStore } from '@/stores/useChatStore';
import FriendshipRequestItem from './FriendshipRequestItem';
import usePaginationHooks from '@/hooks/usePaginationHooks';
import { useUsersStore } from '@/stores/useUsersStore';
const FriendshipRequestList = () => {
  const { friendshipsRequestsData, handleGetFriendshipRequests } =
    useFriendshipHook();
  const selectedUserTab = useUIStore.use.selectedUserTab();
  const chatActive = useChatStore.use.chatActive();
  const [isWaitingFriendshipsRequests, setIsWaitingFriendshipsRequests] =
    useState();
  const requests = friendshipsRequestsData?.friendshipRequests ?? [];
  const { observerTarget } = usePaginationHooks({
    data: friendshipsRequestsData,
    filter: selectedUserTab,
    getNewData: handleGetFriendshipRequests,
    setIsWaiting: setIsWaitingFriendshipsRequests,
  });
  useEffect(() => {
    if (selectedUserTab.toLowerCase() === 'requests') {
      useUsersStore.getState().setFriendshipsRequests(null);
      handleGetFriendshipRequests();
    }
  }, [chatActive, selectedUserTab]);

  return (
    <>
      {requests?.length === 0 ? (
        <p className="text-gray-400 text-sm text-center mt-10">
          No friendship requests available
        </p>
      ) : (
        <div className="flex flex-col gap-4 p-4 overflow-y-auto custom-scrollbar flex-1 min-h-0 pb-20 lg:pb-5 lg:gap-2 ">
          <p className="text-gray-400 text-xs">Friendships requests</p>
          {requests.map((f) => (
            <FriendshipRequestItem key={f.friendshipRequestId} user={f} />
          ))}
          <div ref={observerTarget}></div>
          {isWaitingFriendshipsRequests && (
            <div className="w-full flex justify-center">
              <span className="loading loading-dots loading-sm text-primary text-3xl text-center"></span>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default FriendshipRequestList;
