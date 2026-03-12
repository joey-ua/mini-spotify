import { AppShell, SectionLabel } from '../components/ui';
import { useSpotifyContext } from '../App';

export const PlayerPage = () => {
  const {
    playerState,
    selectedAlbum,
    playbackLoading,
    handlePause,
    handleNext,
    handlePrev,
    handlePlay,
    handleSeek,
    handleVolume,
    isPlaybackReady,
    volume,
  } = useSpotifyContext();

  const player = {
    album: selectedAlbum,
    track: playerState?.track || null,
    isPlaying: isPlaybackReady && !playerState?.paused,
    playbackLoading,
    connected: isPlaybackReady,
    onPrevious: handlePrev,
    onPause: handlePause,
    onPlay: handlePlay,
    onNext: handleNext,
    onSeek: handleSeek,
    onVolume: handleVolume,
    volume,
    progressMs: playerState?.position_ms || 0,
    durationMs: playerState?.duration_ms || 0,
  };

  return (
    <AppShell currentTab="player" player={player}>
      <SectionLabel>Now Playing</SectionLabel>
      {!player.track ? <p className="text-sm text-zinc-500">No track playing yet. Pick and play an album.</p> : null}
    </AppShell>
  );
};
