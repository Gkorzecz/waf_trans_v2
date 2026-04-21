import { IoSearchOutline } from 'react-icons/io5';

const SearchInput = ({ placeholder, setValue, value }) => {
  return (
    <div className="flex">
      <label className="flex items-center input outline-0 w-full bg-gray-800/50 rounded-xl border border-gray-700/50 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 outline-none transition-all">
        <IoSearchOutline className="text-xl text-gray-500" />
        <input
          type="search"
          placeholder={placeholder}
          className="pl-2 pr-4  w-full text-sm "
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
    </div>
  );
};

export default SearchInput;
