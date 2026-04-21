import { getRoomDropdownActions } from '../../../utils/dropdownActions';
import DropdownAction from './DropdownAction';

const RoomDropdown = ({ children, handlers, room }) => {
  const actions = getRoomDropdownActions(handlers, room);
  return (
    <div ref={handlers.dropdownRef} className="flex flex-col">
      {children}
      {handlers.dropdownOpen && (
        <div className="flex flex-col p-3 shadow-sm gap-2 rounded-2xl bg-gray-800/80 md:w-100 lg:w-full">
          {actions.map((action) => (
            <DropdownAction key={action.id} {...action} />
          ))}
        </div>
      )}
    </div>
  );
};

export default RoomDropdown;
