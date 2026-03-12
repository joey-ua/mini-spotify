import { SearchIcon } from './SearchIcon';

export const SearchInput = ({ placeholder = 'Search by album', value, onChange, onSubmit, disabled }) => (
  <form onSubmit={onSubmit} className="flex gap-2">
    <label htmlFor="album-search" className="sr-only">
      Search albums
    </label>
    <div className="flex min-w-0 flex-1 items-center gap-3 border border-zinc-900 bg-zinc-950 px-3 py-3 text-zinc-600">
      <SearchIcon />
      <input
        id="album-search"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="min-w-0 flex-1 bg-transparent text-sm text-zinc-200 outline-none placeholder:text-zinc-600"
        autoComplete="off"
      />
    </div>
  </form>
);
