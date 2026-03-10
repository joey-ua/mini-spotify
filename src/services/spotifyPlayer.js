let sdkLoadPromise = null;

function loadSpotifySDK() {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Browser environment required for Spotify player."),
    );
  }

  if (window.Spotify?.Player) return Promise.resolve();

  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve, reject) => {
    let timeoutId;
    const onReady = () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.onSpotifyWebPlaybackSDKReady = undefined;
      resolve();
    };

    window.onSpotifyWebPlaybackSDKReady = onReady;

    const sdkId = "__spotify-web-playback-sdk";
    const existingScript = document.getElementById(sdkId);
    const script = existingScript || document.createElement("script");
    if (!existingScript) {
      script.src = "https://sdk.scdn.co/spotify-player.js";
      script.id = sdkId;
      script.async = true;
    }

    const markScriptListeners = () => {
      if (existingScript) {
        existingScript.addEventListener("load", onReady, { once: true });
        existingScript.addEventListener(
          "error",
          () => reject(new Error("Failed to load Spotify Web Playback SDK.")),
          {
            once: true,
          },
        );
      }
    };

    script.onload = () => {
      if (window.Spotify?.Player) {
        onReady();
      }
    };
    script.onerror = () =>
      reject(new Error("Failed to load Spotify Web Playback SDK."));
    const mountPoint = document.body || document.documentElement;
    if (!existingScript) {
      mountPoint.appendChild(script);
    } else {
      markScriptListeners();
    }
    timeoutId = setTimeout(
      () =>
        reject(new Error("Timed out while loading Spotify Web Playback SDK.")),
      12000,
    );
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
    onDeviceError?.({ type: "authentication_error", message }),
  );
  player.addListener("account_error", ({ message }) =>
    onDeviceError?.({ type: "account_error", message }),
  );
  player.addListener("playback_error", ({ message }) =>
    onDeviceError?.({ type: "playback_error", message }),
  );
  player.addListener("initialization_error", ({ message }) =>
    onDeviceError?.({ type: "initialization_error", message }),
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
