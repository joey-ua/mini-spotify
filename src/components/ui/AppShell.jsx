import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';
import { PlayerMiniBar } from './PlayerMiniBar';

export const AppShell = ({ children, currentTab, mutedChrome = false, player }) => {
  const hasPlayerPanel = Boolean(player);
  const contentPaddingBottom = hasPlayerPanel ? 'pb-43' : 'pb-28';

  return (
    <div className="relative flex h-[100dvh] min-h-screen max-h-[100dvh] flex-col bg-black">
      {!mutedChrome && <TopBar />}
      <main
        className={`flex-1 min-h-0 overflow-y-auto px-4 ${mutedChrome ? 'pb-0 pt-0' : `${contentPaddingBottom} pt-23`}`}
      >
        {children}
      </main>

      {hasPlayerPanel && (
        <div className={`absolute inset-x-0 z-20  ${mutedChrome ? 'bottom-0' : 'bottom-24'}`}>
          <PlayerMiniBar {...player} />
        </div>
      )}

      {!mutedChrome && <BottomNav currentTab={currentTab} />}
    </div>
  );
};
