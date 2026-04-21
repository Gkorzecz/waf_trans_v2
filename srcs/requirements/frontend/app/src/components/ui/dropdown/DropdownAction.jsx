const DropdownAction = ({ label, icon, className, hidden, onClick }) => {
  if (hidden) return null;

  return (
    <button
      className={`btn btn-sm py-2 text-sm flex items-baseline justify-center gap-3 ${className}`}
      onClick={onClick}
    >
      {icon}
      <p>{label}</p>
    </button>
  );
};

export default DropdownAction;
