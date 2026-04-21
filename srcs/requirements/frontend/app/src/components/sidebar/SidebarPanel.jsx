import SearchInput from '../SearchInput';

const SidebarPanel = ({ searchPlaceholder, onSearch, value, action, children, isSearchVisible = true }) => (
  <div className="flex flex-col gap-6 p-6 pb-20 md:px-14 lg:p-4 h-full overflow-hidden lg:min-w-70">
    <div className="flex flex-col gap-4">
      {isSearchVisible && (
        <SearchInput placeholder={searchPlaceholder} setValue={onSearch} value={value}/>
      )}
      {action && action}
    </div>
    {children}
  </div>
);

export default SidebarPanel;
