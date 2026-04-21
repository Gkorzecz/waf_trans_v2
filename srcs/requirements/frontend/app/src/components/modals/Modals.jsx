import React from 'react';
import CreateRoomModal from './CreateRoomModal';
import JoinRoomModal from './JoinRoomModal';
import PasswordFormModal from './PasswordFormModal';
import UserNameFormModal from './UserNameFormModal';

const Modals = () => {
  return (
    <>
      <CreateRoomModal />
      <JoinRoomModal />
      <PasswordFormModal />
      <UserNameFormModal />
    </>
  );
};

export default Modals;
