import { LogoutButton, Logo } from './';

export const TopBar = () => (
  <header className="absolute inset-x-0 top-0 z-30 border-b border-zinc-900 bg-black/95 backdrop-blur">
    <div className="flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-3">
        <Logo width={140} />
      </div>
      <LogoutButton />
    </div>
  </header>
);
