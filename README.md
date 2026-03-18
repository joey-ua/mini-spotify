# WIP! Mini Spotify

A minimal Spotify web player built with **Vite + React + Tailwind**.

Built for:

- Login / logout via **Authorization Code with PKCE**
- Search tracks
- Current track display
- Play / pause, previous / next, seek, volume
- Browser playback setup with **Spotify Web Playback SDK**
- Playback transfer to the active web device
- Compact, responsive UI

## Requirements / constraints

- Spotify Premium account required for playback
- No download/offline mode
- No stream manipulation
- No non-compliant behavior
- Minimal dependencies

## Prerequisites

- Node.js 20+
- A Spotify Developer App (Client ID + Redirect URI)

## 1) Spotify Developer Dashboard setup

1. Go to https://developer.spotify.com/dashboard/
2. Create an app.
3. In **Settings**, set **Redirect URI** to your local URL.

   Spotify requires HTTPS unless you are using a loopback address. For local development:
   - Use an explicit loopback URI: `http://127.0.0.1:5175/` (or `http://[::1]:5175/`)
   - Do **not** use `localhost`.

4. Enable Spotify Web API access for the app.
5. Copy the **Client ID**.
6. Save.

Important: Only the exact URI above is whitelisted by default in `.env.example`.
If your frontend runs elsewhere, update this URI in both Spotify dashboard and `.env`.

## 2) Environment

1. Copy `.env.example` to `.env`
2. Set `VITE_SPOTIFY_CLIENT_ID`.
3. Set `VITE_SPOTIFY_REDIRECT_URI` (exactly matching dashboard value).

## 3) Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5175`.

## 4) Notes on required OAuth + playback

- Auth flow uses **PKCE** and stores tokens in `localStorage`.
- Access token is refreshed automatically when needed.
- Playback is done with the **Web Playback SDK**.
- Playback API calls are made via Spotify Web API:
  - `/search` for tracks
  - `/me/player` transfer to the active web device
  - `/me/player/play` for track URI playback

## Error handling behavior

- **Token expiry**
  - API calls with `401` trigger session refresh and clear session if refresh fails.
- **Autoplay restrictions**
  - If playback is blocked, UI shows a warning and asks for user interaction before retrying.
- **Missing Premium**
  - On profile read, app checks `product === "premium"`.
  - If non-premium, playback is blocked with a clear message.
- **Inactive device**
  - Controls are disabled when SDK device is not ready.
  - Playback transfer errors also show a specific message.

## Minimal architecture

- `src/config/spotify.js` – Spotify constants + env values
- `src/services/spotifyAuth.js` – PKCE + token exchange/refresh/persistence
- `src/services/spotifyApi.js` – Web API wrappers (`search`, `profile`, playback actions)
- `src/services/spotifyPlayer.js` – Web Playback SDK loader and player lifecycle
- `src/components/*` – lightweight, focused UI pieces
- `src/App.jsx` – orchestration and control flow

## Security / behavior notes

- No audio is downloaded or cached locally.
- No offline fallback.
- No editing or filtering of stream payloads.
- Tokens are stored only in browser storage for session continuity.
