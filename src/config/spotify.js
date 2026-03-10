export const SPOTIFY_AUTH_URL = "https://accounts.spotify.com/authorize";
export const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
export const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

export const SPOTIFY_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
const browserOrigin =
  typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:5173";

export const SPOTIFY_REDIRECT_URI =
  import.meta.env.VITE_SPOTIFY_REDIRECT_URI || `${browserOrigin}/`;
export const SPOTIFY_PLAYER_NAME =
  import.meta.env.VITE_SPOTIFY_PLAYER_NAME || "Mini Spotify Player";

export const SPOTIFY_SCOPES = [
  "user-read-email",
  "user-read-private",
  "user-read-currently-playing",
  "user-read-playback-state",
  "user-modify-playback-state",
  "streaming",
].join(" ");
