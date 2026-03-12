export const SquareControl = ({ icon, primary = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex h-14 items-center justify-center border transition focus:outline-none focus:ring-2 focus:ring-purple-500/60 ${
      primary
        ? "border-purple-500 bg-purple-500 text-black hover:bg-purple-400"
        : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-purple-500/50 hover:text-white"
    }`}
  >
    {icon}
  </button>
);
