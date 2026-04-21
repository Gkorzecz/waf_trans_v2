import { joinRoom } from '@/apiCalls/roomApi';
import BasicModalLayout from '@/layout/BasicModalLayout';
import { useRoomStore } from '@/stores/useRoomStore';
import { notify } from '@/utils/notify';
import { modalIds } from '@/utils/modalIds';
const JoinRoomModal = () => {
  const room = useRoomStore.use.roomToJoin();
  const deleteRoom = useRoomStore.use.deleteRoom();
  const setRoomToJoin = useRoomStore.use.setRoomToJoin();

  const handleRoomJoin = async () => {
    try {
      const res = await joinRoom(room.id);
      deleteRoom(room.id);
      setRoomToJoin(null);
      notify.show(res.message);
      const checkbox = document.getElementById(modalIds.joinRoomModalId);
      if (checkbox) checkbox.checked = false;
    } catch (error) {
      notify.error(error.response.data.message);
    }
  };

  return (
    <BasicModalLayout modalId={modalIds.joinRoomModalId}>
      <div className="modal-box max-w-100 w-full min-h-0 flex flex-col justify-center px-5 relative gap-1">
        <p className="text-center text-lg font-semimedium">
          Do you want to join {room?.topic} ?
        </p>
        <div className="modal-action w-full bg-red-600/0">
          <label
            htmlFor={modalIds.joinRoomModalId}
            className="btn flex-1 px-4 py-2 bg-linear-to-br from-error to-red-600 hover-lift transition-all ease-in-out"
            type="button"
          >
            No
          </label>

          <button
            className="btn flex-1 px-4 py-2 bg-linear-to-br from-primary to-purple-600 hover-lift transition-all ease-in-out"
            type="button"
            onClick={() => handleRoomJoin()}
          >
            Yes
          </button>
        </div>
      </div>
    </BasicModalLayout>
  );
};

export default JoinRoomModal;
