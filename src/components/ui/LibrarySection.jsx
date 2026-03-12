import { AlbumList } from "./AlbumList";
import { SectionLabel } from "./SectionLabel";

export const LibrarySection = ({ albums = [], onSelectAlbum, onPlayAlbum }) => (
  <section className="space-y-4">
    <SectionLabel>Saved albums</SectionLabel>
    {albums.length === 0 ? (
      <p className="rounded-md border border-zinc-900 bg-zinc-950 px-3 py-4 text-sm text-zinc-500">No saved albums yet.</p>
    ) : (
      <AlbumList albums={albums} onSelectAlbum={onSelectAlbum} onPlayAlbum={onPlayAlbum} />
    )}
  </section>
);
