export const PrimaryButton = ({ children, className = '', onClick, disabled, type = 'button' }) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex h-12 items-center justify-center border border-purple-500 bg-purple-500 px-4 text-sm font-medium text-black transition hover:bg-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/60 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
  >
    {children}
  </button>
);
