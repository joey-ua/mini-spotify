import { AlbumArt } from './AlbumArt';
import { CloseIcon } from './CloseIcon';
import { IconButton } from './IconButton';
import { PlayIcon } from './PlayIcon';
import { PrimaryButton } from './PrimaryButton';
import { TrackRow } from './TrackRow';

export const AlbumDetailsModal = ({
  album,
  tracks = [],
  onPlay,
  onPlayTrack,
  activeTrackUri,
  playbackLoading = false,
  onClose,
  disabled = false,
  loading = false,
}) => {
  const isBusy = disabled || loading || playbackLoading;

  const playAlbum = () => {
    if (isBusy) return;
    onPlay?.(album);
  };

  const playTrack = (track) => {
    if (isBusy) return;
    onPlayTrack?.(album, track);
  };

  const playButtonLabel = loading
    ? 'Loading tracks…'
    : playbackLoading
      ? 'Starting playback…'
      : 'Play album';

  if (!album) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70"
        role="button"
        aria-label="Close album details"
        onClick={onClose}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            onClose?.();
          }
        }}
        tabIndex={0}
      />

      <div className="relative z-10 w-full overflow-hidden border border-zinc-800 bg-black">
        <div className="flex items-start justify-between border-b border-zinc-900 p-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.35em] text-zinc-500">Album</p>
            <h3 className="mt-1 text-lg font-medium text-white">{album.title || album.name}</h3>
            <p className="text-sm text-zinc-400">{album.artist}</p>
          </div>
          <IconButton onClick={onClose} title="Close">
            <CloseIcon />
          </IconButton>
        </div>

        <div className="grid gap-4 p-4 md:grid-cols-[160px_1fr]">
          <AlbumArt album={album} square className="h-40 w-40" />
          <div className="space-y-3">
            <p className="text-xs text-zinc-500">
              {album.year ? `Released ${album.year}` : 'Release date unavailable'}
            </p>
            <p className="text-xs text-zinc-400">{album.total_tracks || 0} tracks</p>
            <PrimaryButton onClick={playAlbum} disabled={isBusy}>
              {isBusy ? (
                <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-black/40 border-l-black border-r-black/20" />
              ) : (
                <PlayIcon className="mr-2" />
              )}
              {playButtonLabel}
            </PrimaryButton>
          </div>
        </div>

        <div className="border-t border-zinc-900 p-4">
          <h4 className="mb-3 text-sm uppercase tracking-[0.25em] text-zinc-500">Tracks</h4>
          <div className="space-y-2 max-h-126 overflow-y-auto pr-2">
            {loading && tracks.length === 0 ? (
              <p className="text-sm text-zinc-500">Loading tracks…</p>
            ) : tracks.length === 0 ? (
              <p className="text-sm text-zinc-500">No tracks loaded.</p>
            ) : (
              tracks.map((track, index) => (
                <TrackRow
                  key={track.id || `${album.id}-track-${index}`}
                  index={index + 1}
                  title={track.name}
                  artist={track.artist}
                  duration={track.duration_ms || 0}
                  active={Boolean(activeTrackUri && track?.uri && track.uri === activeTrackUri)}
                  disabled={isBusy}
                  onClick={() => playTrack(track)}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
