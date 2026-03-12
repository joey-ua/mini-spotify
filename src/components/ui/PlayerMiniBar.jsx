import { IconButton } from './IconButton';
import { PauseIcon } from './PauseIcon';
import { PlayIcon } from './PlayIcon';
import { NextIcon } from './NextIcon';
import { PrevIcon } from './PrevIcon';

export const PlayerMiniBar = ({
  album,
  track,
  isPlaying,
  playbackLoading = false,
  connected,
  onPrevious,
  onPause,
  onPlay,
  onNext,
}) => {
  const currentTrackName = track?.name || album?.title || album?.name || 'No track selected';
  const currentArtist = track?.artist || album?.artist || 'Unknown artist';
  const hasTrack = Boolean(track?.name);
  const action = isPlaying ? onPause : onPlay;
  const controlsDisabled = !connected || !hasTrack || playbackLoading;

  return (
    <section className="border border-zinc-800 bg-black/90 px-4 py-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="mt-1 truncate text-sm text-white">{currentTrackName}</div>
          <div className="truncate text-xs text-zinc-500">
            {playbackLoading ? 'Starting playback…' : currentArtist}
          </div>
        </div>
        <div className="flex gap-2">
          <IconButton>
            <PrevIcon onClick={onPrevious} disabled={controlsDisabled} title="Previous track" />
          </IconButton>
          <IconButton onClick={action} disabled={controlsDisabled} title={isPlaying ? 'Pause' : 'Play'}>
            {playbackLoading ? (
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-r-transparent" />
            ) : isPlaying ? (
              <PauseIcon />
            ) : (
              <PlayIcon />
            )}
          </IconButton>
          <IconButton>
            <NextIcon onClick={onNext} disabled={controlsDisabled} title="Previous track" />
          </IconButton>
        </div>
      </div>
    </section>
  );
};
