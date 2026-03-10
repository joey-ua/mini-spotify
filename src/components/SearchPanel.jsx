import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

function trackTime(valueMs) {
  const mins = Math.floor(valueMs / 60000);
  const secs = Math.floor((valueMs % 60000) / 1000)
    .toString()
    .padStart(2, '0');
  return `${mins}:${secs}`;
}

export function SearchPanel({ query, onQueryChange, onSearch, tracks, onPlayTrack, disabled }) {
  return (
    <section className="panel search">
      <form className="search-form" onSubmit={onSearch}>
        <label htmlFor="track-search" className="sr-only">
          Search track
        </label>
        <InputText
          id="track-search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search tracks"
          disabled={disabled}
          autoComplete="off"
          className="search-input"
        />
        <Button
          type="submit"
          icon="pi pi-search"
          label="Search"
          size="small"
          disabled={disabled || !query.trim()}
          aria-label="Search tracks"
        />
      </form>

      <ul className="track-list" aria-live="polite">
        {tracks.map((track) => (
          <li key={track.id} className="track-row">
            <div className="track-meta">
              <div><strong>{track.name}</strong></div>
              <div>{track.artist}</div>
              <div className="small">{track.album} · {trackTime(track.duration_ms)}</div>
            </div>
            <Button
              icon="pi pi-play"
              size="small"
              onClick={() => onPlayTrack(track.uri)}
              disabled={disabled}
              aria-label={`Play ${track.name}`}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
