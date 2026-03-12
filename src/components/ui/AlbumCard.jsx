import { AlbumArt } from './AlbumArt';
import { IconButton } from './IconButton';
import { PlayIcon } from './PlayIcon';

export const AlbumCard = ({ album, onSelectAlbum, onPlayAlbum, disabled }) => {
  const title = album?.title || album?.name || 'Unknown album';
  const year = album?.year || '';
  const artist = album?.artist || 'Unknown artist';

  const handlePlay = (event) => {
    event.stopPropagation();
    if (!disabled) {
      onPlayAlbum?.(album);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className="group flex w-full items-center gap-3 border border-zinc-900 bg-zinc-950 p-2 text-left transition hover:border-purple-500/50 hover:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-purple-500/60"
      onClick={() => {
        if (!disabled) onSelectAlbum?.(album);
      }}
      onKeyDown={(event) => {
        if (disabled || (event.key !== 'Enter' && event.key !== ' ')) {
          return null;
        }

        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectAlbum?.(album);
        }
      }}
    >
      <AlbumArt album={album} small />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-white">{title}</div>
        <div className="mt-1 truncate text-xs uppercase tracking-[0.18em] text-zinc-500">{artist}</div>
        <div className="mt-1 text-[11px] text-zinc-600">
          {year ? `${year} · ${album.total_tracks || 0} tracks` : `${album.total_tracks || 0} tracks`}
        </div>
      </div>
      <IconButton onClick={handlePlay} disabled={disabled} aria-label={`Play ${title}`}>
        <PlayIcon />
      </IconButton>
    </div>
  );
};
