import { AppShell, SearchSection } from '../components/ui';
import { useSpotifyContext } from '../App';

export const HomePage = () => {
  const {
    albums,
    handleSearchCallback,
    handleSelectAlbum,
    handlePlaySelection,
    hasSession,
    selectedAlbum,
    selectedAlbumTracks,
    searchLoading,
    searchQuery,
    setSearchQuery,
    playbackLoading,
    handleNext,
    handlePrev,
    handleTogglePlay,
    handleSeek,
    handleVolume,
    isPlaybackReady,
    playerState,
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
    <AppShell currentTab="home" player={hasSession ? player : null}>
      <SearchSection
        albums={albums}
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onSearch={handleSearchCallback}
        onSelectAlbum={handleSelectAlbum}
        onPlayAlbum={handlePlaySelection}
        selectedAlbum={selectedAlbum}
        selectedAlbumTracks={selectedAlbumTracks}
        disabled={searchLoading || playbackLoading}
        hasSession={hasSession}
        loading={searchLoading}
      />
    </AppShell>
  );
};
