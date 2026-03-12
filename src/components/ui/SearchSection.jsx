import { AlbumList } from './AlbumList';
import { PrimaryButton } from './PrimaryButton';
import { SearchInput } from './SearchInput';
import { SectionLabel } from './SectionLabel';
import { TrackRow } from './TrackRow';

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
  selectedAlbum,
  selectedAlbumTracks,
  disabled,
  hasSession,
  loading,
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

      {selectedAlbum ? (
        <div className="space-y-3 border border-zinc-900 bg-black/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-[0.35em] text-zinc-500">Selected album</div>
              <div className="mt-1 truncate text-sm font-medium text-white">{selectedAlbum.title || selectedAlbum.name}</div>
              <div className="text-xs text-zinc-400">{selectedAlbum.artist}</div>
            </div>
            <PrimaryButton
              onClick={() => onPlayAlbum?.(selectedAlbum)}
              disabled={disabled}
            >
              Play album
            </PrimaryButton>
          </div>

          <div className="space-y-2">
            {selectedAlbumTracks.length === 0 ? (
              <p className="text-sm text-zinc-500">No tracks loaded for this album.</p>
            ) : (
              selectedAlbumTracks.map((track, index) => (
                <TrackRow
                  key={track.id}
                  index={index + 1}
                  title={track.name}
                  artist={track.artist}
                  duration={track.duration_ms}
                />
              ))
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
};
