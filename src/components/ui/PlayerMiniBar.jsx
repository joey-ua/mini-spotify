import { IconButton } from './IconButton';
import { PauseIcon } from './PauseIcon';
import { PlayIcon } from './PlayIcon';
import { NextIcon } from './NextIcon';
import { PrevIcon } from './PrevIcon';

const formatTrackTime = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return '--:--';
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000)
    .toString()
    .padStart(2, '0');
  return `${minutes}:${seconds}`;
};

export const PlayerMiniBar = ({
  album,
  track,
  isPlaying,
  connected,
  onPrevious,
  onPause,
  onPlay,
  onNext,
  progressMs = 0,
  durationMs = 0,
}) => {
  const currentTrackName = track?.name || album?.title || album?.name || 'No track selected';
  const currentArtist = track?.artist || album?.artist || 'Unknown artist';
  const hasTrack = Boolean(track?.name);
  const action = isPlaying ? onPause : onPlay;

  return (
    <section className="border border-zinc-800 bg-black/90 px-3 py-2">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="mt-1 truncate text-sm text-white">{currentTrackName}</div>
          <div className="truncate text-xs text-zinc-500">{currentArtist}</div>
        </div>
        <div className="flex gap-2">
          <IconButton>
            <PrevIcon onClick={onPrevious} disabled={!connected} title="Previous track" />
          </IconButton>
          <IconButton onClick={action} disabled={!connected || !hasTrack} title={isPlaying ? 'Pause' : 'Play'}>
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </IconButton>
          <IconButton>
            <NextIcon onClick={onNext} disabled={!connected} title="Previous track" />
          </IconButton>
        </div>
      </div>
    </section>
  );
};
