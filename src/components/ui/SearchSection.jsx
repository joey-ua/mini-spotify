import { AlbumList } from './AlbumList';
import { SearchInput } from './SearchInput';
import { SectionLabel } from './SectionLabel';
import { AlbumDetailsModal } from './AlbumDetailsModal';

const formatStatusMessage = ({ hasSession, loading, albums, query }) => {
  if (!hasSession) {
    return 'Log in to search and play albums.';
  }

  if (loading) {
    return 'Loading albums…';
  }

  if (!query.trim()) {
    return 'Search Spotify for an album to begin.';
  }

  return albums.length === 0 ? 'No albums found. Try another search.' : '';
};

export const SearchSection = ({
  albums,
  query,
  onQueryChange,
  onSearch,
  onSelectAlbum,
  onPlayAlbum,
  onPlayTrack,
  activeTrackUri,
  playbackLoading = false,
  selectedAlbum,
  selectedAlbumTracks,
  disabled,
  hasSession,
  loading,
  onCloseAlbum,
}) => {
  const status = formatStatusMessage({
    hasSession,
    loading,
    albums,
    query,
  });

  return (
    <section className="space-y-4">
      <SearchInput
        value={query}
        onChange={onQueryChange}
        onSubmit={onSearch}
        disabled={disabled || !hasSession}
      />

      {onSearch && status ? <p className="text-sm text-zinc-500">{status}</p> : null}

      <SectionLabel>Results</SectionLabel>
      <AlbumList
        albums={albums}
        onSelectAlbum={onSelectAlbum}
        onPlayAlbum={onPlayAlbum}
        disabled={disabled}
      />

      <AlbumDetailsModal
        album={selectedAlbum}
        tracks={selectedAlbumTracks}
        onPlay={onPlayAlbum}
        onPlayTrack={onPlayTrack}
        activeTrackUri={activeTrackUri}
        playbackLoading={playbackLoading}
        onClose={onCloseAlbum}
        disabled={disabled}
        loading={loading}
      />
    </section>
  );
};
