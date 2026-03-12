export const AlbumArt = ({ album, small = false, square = false }) => {
  const size = small ? 'h-14 w-14' : square ? 'h-24 w-24' : 'h-28 w-28';

  return (
    <div className={`relative ${size} shrink-0 overflow-hidden border border-zinc-800 bg-zinc-900`}>
      <div className={`absolute inset-0 bg-linear-to-br ${album.color}`} />
      <div className="absolute inset-[10%] border border-white/20" />
      <div className="absolute bottom-2 left-2 right-2 h-4 border border-black/30 bg-black/20" />
      <div className="absolute left-2 top-2 h-3 w-3 bg-black/30" />
    </div>
  );
};
