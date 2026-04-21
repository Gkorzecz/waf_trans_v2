const TabBar = ({ tabs, activeTab, onTabChange, variant = 'underline' }) => {
  const baseClass = 'flex-1 text-sm font-medium cursor-pointer transition-all';

  const variants = {
    underline: (isActive) =>
      `${baseClass} py-4 border-b-2
       ${
         isActive
           ? 'border-primary text-primary'
           : 'border-gray-800 text-gray-400 hover:text-gray-300 transition-colors duration-200'
       }`,
    pill: (isActive) =>
      `${baseClass} py-2 px-3 rounded-lg border border-transparent
       ${
         isActive
           ? 'bg-primary/20 text-primary border-primary/30'
           : 'text-gray-400 hover:bg-gray-800/50'
       }`,
  };

  return (
    <div
      className={`flex justify-between shrink-0 items-center min-h-16   ${variant != 'underline' ? 'gap-3 p-4' : 'pb-4'}`}
    >
      {tabs.map((t) => (
        <button
          key={t}
          className={variants[variant](activeTab === t)}
          onClick={() => onTabChange(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
};

export default TabBar;
