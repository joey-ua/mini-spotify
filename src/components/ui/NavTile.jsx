import { Link } from 'react-router-dom';

export const NavTile = ({ icon, label, active, to }) => (
  <Link
    to={to}
    className={`flex h-16 flex-col items-center justify-center gap-1 border text-[10px] uppercase tracking-[0.22em] transition ${
      active
        ? 'border-transparent bg-purple-500/60 text-black'
        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-purple-500/40 hover:text-white'
    }`}
  >
    {icon}
    <span>{label}</span>
  </Link>
);
