export const IconButton = ({ children, className = '', onClick, disabled, type = 'button', title = '' }) => (
  <button
    title={title}
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`cursor-pointer flex p-2 items-center justify-center border transition border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-purple-500/40 hover:text-white ${className}`}
  >
    {children}
  </button>
);
