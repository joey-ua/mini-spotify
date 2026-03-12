import { AppShell, LibrarySection } from '../components/ui';
import { useSpotifyContext } from '../App';

export const FavoritesPage = () => {
  const {
    handleNext,
    handlePrev,
    handlePlaySelection,
    handleSelectAlbum,
    handleSeek,
    handleTogglePlay,
    handleVolume,
    isPremium,
    isPlaybackReady,
    library,
    playerState,
    selectedAlbum,
    volume,
  } = useSpotifyContext();

  const player = {
    album: selectedAlbum,
    track: playerState?.track || null,
    isPlaying: isPlaybackReady && !playerState?.paused,
    connected: isPlaybackReady,
    onPrevious: handlePrev,
    onPause: handleTogglePlay,
    onPlay: handleTogglePlay,
    onNext: handleNext,
    onSeek: handleSeek,
    onVolume: handleVolume,
    volume,
    progressMs: playerState?.position_ms || 0,
    durationMs: playerState?.duration_ms || 0,
  };

  return (
    <AppShell currentTab="library" player={player}>
      <LibrarySection
        albums={library}
        onSelectAlbum={handleSelectAlbum}
        onPlayAlbum={isPremium ? handlePlaySelection : undefined}
      />
    </AppShell>
  );
};
