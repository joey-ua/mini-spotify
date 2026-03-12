const formatTrackTime = (durationMs) => {
  if (!Number.isFinite(durationMs)) {
    return durationMs || "";
  }

  const minutes = Math.floor(durationMs / 60000);
  const seconds = Math.floor((durationMs % 60000) / 1000)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${seconds}`;
};

export const TrackRow = ({ index, title, artist, duration, active = false }) => (
  <div
    className={`grid grid-cols-[28px_1fr_auto] items-center gap-3 border px-3 py-3 ${
      active ? "border-purple-500/50 bg-purple-500/10" : "border-zinc-900 bg-black"
    }`}
  >
    <div className="text-xs text-zinc-500">{index}</div>
    <div className="min-w-0">
      <div className={`truncate text-sm ${active ? "text-white" : "text-zinc-300"}`}>{title}</div>
      {artist ? <div className="truncate text-xs text-zinc-500">{artist}</div> : null}
    </div>
    <div className="text-xs text-zinc-500">{formatTrackTime(duration)}</div>
  </div>
);
