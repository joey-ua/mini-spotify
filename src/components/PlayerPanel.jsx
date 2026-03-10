import { Button } from "primereact/button";
import { Slider } from "primereact/slider";

function formatTime(ms) {
  const total = Math.max(0, ms || 0);
  const mins = Math.floor(total / 60000);
  const secs = Math.floor((total % 60000) / 1000)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
}

export function PlayerPanel({
  connected,
  state,
  onTogglePlay,
  onPrevious,
  onNext,
  onSeek,
  onVolume,
  volume,
}) {
  const track = state?.track;

  return (
    <section className="panel">
      <div className="track-now">
        {track ? (
          <>
            <div className="track-title">{track.name}</div>
            <div className="small">{track.artist}</div>
            <div className="small">
              {formatTime(state.position_ms)} / {formatTime(track.duration_ms)}
            </div>
          </>
        ) : (
          <div className="small">No active track.</div>
        )}
      </div>

      <div className="controls" aria-label="Playback controls">
        <Button
          icon="pi pi-backward"
          onClick={onPrevious}
          disabled={!connected}
          aria-label="Previous track"
          size="small"
        />
        <Button
          icon={state?.paused ? "pi pi-play" : "pi pi-pause"}
          onClick={onTogglePlay}
          disabled={!connected || !track}
          aria-label={state?.paused ? "Play" : "Pause"}
          size="small"
        />
        <Button
          icon="pi pi-forward"
          onClick={onNext}
          disabled={!connected}
          aria-label="Next track"
          size="small"
        />
      </div>

      <div className="control-row">
        <label htmlFor="seek-slider" className="small">
          Seek
        </label>
        <Slider
          id="seek-slider"
          value={state?.position_ms || 0}
          max={track?.duration_ms || 100}
          onChange={(e) => onSeek(e.value)}
          disabled={!connected || !track}
          className="w-full"
        />
      </div>

      <div className="control-row">
        <label htmlFor="volume-slider" className="small">
          Volume
        </label>
        <Slider
          id="volume-slider"
          value={volume}
          min={0}
          max={100}
          onChange={(e) => onVolume(e.value)}
          disabled={!connected}
          className="w-full"
        />
      </div>
    </section>
  );
}
