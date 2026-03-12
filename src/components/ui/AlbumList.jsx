import { AlbumCard } from './AlbumCard';

export const AlbumList = ({
  albums,
  onSelectAlbum,
  onPlayAlbum,
  disabled = false,
}) => (
  <div className="space-y-2">
    {albums.map((album) => (
      <AlbumCard
        key={album.id}
        album={album}
        onSelectAlbum={onSelectAlbum}
        onPlayAlbum={onPlayAlbum}
        disabled={disabled}
      />
    ))}
  </div>
);
