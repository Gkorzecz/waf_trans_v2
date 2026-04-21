import DropdownAction from './DropdownAction';
import { getUserDropdownActions } from '@/utils/dropdownActions';

const UserDropdown = ({ children, user, handlers }) => {
  const actions = getUserDropdownActions(
    user,
    handlers,
    handlers.selectedUserTab,
  );

  return (
    <div ref={handlers.dropdownRef}>
      <div
        role="button"
        className={`p-2.5 rounded-lg hover:bg-gray-800/50 cursor-pointer hover-lift transition-all
          ${!user.isBlocked && handlers.selectedUserTab === 'Friends' && user.status === 'offline' ? 'opacity-70' : ''}
          ${handlers.dropdownOpen ? 'bg-linear-to-r from-primary/20 to-purple-600/20 border border-primary/30' : 'border border-transparent'}`}
        onClick={() => handlers.setDropdownOpen(!handlers.dropdownOpen)}
      >
        {children}
      </div>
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

export default UserDropdown;
