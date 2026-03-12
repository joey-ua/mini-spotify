import { NavTile } from "./NavTile";
import { HomeIcon } from "./HomeIcon";
import { StackIcon } from "./StackIcon";
import { TapeIcon } from "./TapeIcon";

export const BottomNav = ({ currentTab }) => {
  const items = [
    { key: 'home', label: 'Home', icon: <HomeIcon />, path: '/home' },
    { key: 'library', label: 'Library', icon: <StackIcon />, path: '/favorites' },
    { key: 'player', label: 'Player', icon: <TapeIcon />, path: '/player' },
  ];

  return (
    <nav className="absolute inset-x-0 bottom-0 z-30 border-t border-zinc-900 bg-black/95 px-4 pb-6 pt-3 backdrop-blur">
      <div className="grid grid-cols-3 gap-2">
        {items.map((item) => (
          <NavTile
            key={item.key}
            active={item.key === currentTab}
            label={item.label}
            icon={item.icon}
            to={item.path}
          />
        ))}
      </div>
    </nav>
  );
};
