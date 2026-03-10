import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";

function trackTime(valueMs) {
  const mins = Math.floor(valueMs / 60000);
  const secs = Math.floor((valueMs % 60000) / 1000)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
}

function AlbumCard({
  album,
  disabled,
  onPlayTrack,
  onSelectAlbum,
  isSelected,
}) {
  return (
    <li className={`album-row${isSelected ? " is-selected" : ""}`}>
      <img
        src={album.image}
        alt=""
        className="album-cover"
        width="56"
        height="56"
      />
      <div className="track-meta">
        <div>
          <strong>{album.name}</strong>
        </div>
        <div>{album.artist}</div>
        <div className="small">
          {album.year || "—"} · {album.total_tracks} tracks
        </div>
      </div>
      <Button
        icon="pi pi-list"
        size="small"
        onClick={() => onSelectAlbum(album)}
        disabled={disabled}
        aria-label={`Show tracks for ${album.name}`}
      />
      <Button
        icon="pi pi-play"
        size="small"
        onClick={() => onPlayTrack(album)}
        disabled={disabled}
        aria-label={`Play album ${album.name}`}
      />
    </li>
  );
}

export function SearchPanel({
  query,
  onQueryChange,
  onSearch,
  tracks,
  onPlayTrack,
  onSelectAlbum,
  disabled,
  selectedAlbum,
  selectedAlbumTracks,
}) {
  return (
    <section className="panel search">
      <form className="search-form" onSubmit={onSearch}>
        <label htmlFor="track-search" className="sr-only">
          Search album
        </label>
        <InputText
          id="album-search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search albums"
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
          aria-label="Search albums"
        />
      </form>

      <ul className="track-list" aria-live="polite">
        {tracks.map((album) => (
          <AlbumCard
            key={album.id}
            album={album}
            disabled={disabled}
            onPlayTrack={onPlayTrack}
            onSelectAlbum={onSelectAlbum}
            isSelected={selectedAlbum?.id === album.id}
          />
        ))}
      </ul>

      {selectedAlbum ? (
        <div className="album-track-list">
          <h3>
            {selectedAlbum.name} — {selectedAlbum.artist}
          </h3>
          <ul>
            {selectedAlbumTracks.map((track, index) => (
              <li key={track.id} className="small">
                {index + 1}. {track.name} · {track.artist} ·{" "}
                {trackTime(track.duration_ms)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
