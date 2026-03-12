import { AlbumDetailsModal, AppShell, LibrarySection } from '../components/ui';
import { useSpotifyContext } from '../App';

export const FavoritesPage = () => {
  const {
    handleNext,
    handlePrev,
    handlePlaySelection,
    handleSelectAlbum,
    clearSelectedAlbum,
    handleSeek,
    handleTogglePlay,
    handleVolume,
    isPlaybackReady,
    library,
    playerState,
    selectedAlbum,
    selectedAlbumTracks,
    searchLoading,
    playbackLoading,
    volume,
  } = useSpotifyContext();

  const player = {
    album: selectedAlbum,
    track: playerState?.track || null,
    isPlaying: isPlaybackReady && !playerState?.paused,
    playbackLoading,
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
      <LibrarySection albums={library} onSelectAlbum={handleSelectAlbum} onPlayAlbum={handlePlaySelection} />
      <AlbumDetailsModal
        album={selectedAlbum}
        tracks={selectedAlbumTracks}
        onPlay={handlePlaySelection}
        onPlayTrack={handlePlaySelection}
        activeTrackUri={playerState?.track?.uri}
        playbackLoading={playbackLoading}
        onClose={clearSelectedAlbum}
        disabled={searchLoading || playbackLoading}
        loading={searchLoading}
      />
    </AppShell>
  );
};
