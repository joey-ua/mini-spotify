import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';
import { PlayerMiniBar } from './PlayerMiniBar';

export const AppShell = ({ children, currentTab, mutedChrome = false, player }) => {
  const hasPlayerPanel = Boolean(player);
  const contentPaddingBottom = hasPlayerPanel ? 'pb-40' : 'pb-28';

  return (
    <div className="relative flex h-100dvh min-h-screen max-h-screen flex-col bg-black">
      {!mutedChrome && <TopBar />}
      <main className={`flex-1 overflow-y-auto px-4 ${mutedChrome ? 'pb-0 pt-0' : `${contentPaddingBottom} pt-20`}`}>
        {children}
      </main>

      {hasPlayerPanel && (
        <div className={`absolute inset-x-0 z-20 px-4 ${mutedChrome ? 'bottom-0' : 'bottom-20'} pb-4`}>
          <PlayerMiniBar {...player} />
        </div>
      )}

      {!mutedChrome && <BottomNav currentTab={currentTab} />}
    </div>
  );
};
