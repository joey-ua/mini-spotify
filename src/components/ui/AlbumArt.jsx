import { useState } from 'react';

export const AlbumArt = ({ album = {}, small = false, square = false, className = '' }) => {
  const size = small ? 'h-14 w-14' : square ? 'h-24 w-24' : 'h-28 w-28';
  const baseSize = className || size;
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = album.image;
  const fallbackText = (album.title || album.name || 'A').slice(0, 2).toUpperCase();
  const showImage = Boolean(imageUrl) && !imageFailed;

  return (
    <div className={`relative ${baseSize} shrink-0 overflow-hidden border border-zinc-800 bg-zinc-900`}>
      {showImage ? (
        <img
          src={imageUrl}
          alt={`${album.title || album.name || 'Album'} cover`}
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-zinc-900 text-xs font-semibold text-zinc-400">
          <span>{fallbackText}</span>
        </div>
      )}
    </div>
  );
};
