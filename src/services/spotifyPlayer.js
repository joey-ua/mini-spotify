let sdkLoadPromise = null;

function loadSpotifySDK() {
  if (window.Spotify?.Player) return Promise.resolve();

  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Spotify Web Playback SDK."));
    document.body.appendChild(script);
  });

  return sdkLoadPromise;
}

export async function createPlayer({
  name,
  getOAuthToken,
  onReady,
  onNotReady,
  onState,
  onDeviceError,
}) {
  await loadSpotifySDK();
  const player = new window.Spotify.Player({
    name,
    getOAuthToken: async (cb) => {
      try {
        const token = await getOAuthToken();
        cb(token);
      } catch {
        cb("");
      }
    },
    volume: 0.5,
  });

  player.addListener("ready", ({ device_id }) => onReady?.(device_id));
  player.addListener("not_ready", ({ device_id }) => onNotReady?.(device_id));
  player.addListener("player_state_changed", onState);
  player.addListener("authentication_error", ({ message }) =>
    onDeviceError?.({ type: "auth", message }),
  );
  player.addListener("account_error", ({ message }) =>
    onDeviceError?.({ type: "account", message }),
  );
  player.addListener("playback_error", ({ message }) =>
    onDeviceError?.({ type: "playback", message }),
  );
  player.addListener("initialization_error", ({ message }) =>
    onDeviceError?.({ type: "initialization", message }),
  );

  const connected = await player.connect();
  if (!connected) {
    throw new Error("Unable to connect to Spotify Web Playback SDK.");
  }

  return player;
}

export function destroyPlayer(player) {
  if (!player) return;
  player.disconnect();
}
