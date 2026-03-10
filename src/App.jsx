import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "primereact/button";
import { SPOTIFY_CLIENT_ID, SPOTIFY_PLAYER_NAME } from "./config/spotify";
import {
  buildAuthRedirect,
  clearAuthSession,
  consumePkceState,
  exchangeAuthCode,
  isTokenExpired,
  loadAuthSession,
  persistPkceState,
  refreshAccessToken,
  saveAuthSession,
} from "./services/spotifyAuth";
import {
  getCurrentProfile,
  playUrisOnDevice,
  searchTracks,
  transferPlaybackToDevice,
} from "./services/spotifyApi";
import { createPlayer, destroyPlayer } from "./services/spotifyPlayer";
import { LoginPanel } from "./components/LoginPanel";
import { PlayerPanel } from "./components/PlayerPanel";
import { SearchPanel } from "./components/SearchPanel";
import { StatusMessage } from "./components/StatusMessage";

const initialSession = loadAuthSession();

function buildReadableTrack(state) {
  if (!state?.track_window?.current_track) {
    return null;
  }

  const track = state.track_window.current_track;
  return {
    name: track.name,
    artist: track.artists?.map((a) => a.name).join(", ") || "Unknown Artist",
    album: track.album?.name || "",
    duration_ms: track.duration_ms,
    uri: track.uri,
  };
}

function deriveErrorType(message) {
  const text = (message || "").toLowerCase();
  if (text.includes("token")) return "token";
  if (text.includes("autoplay")) return "autoplay";
  if (text.includes("premium") || text.includes("restricted")) return "premium";
  if (text.includes("device") || text.includes("inactive")) return "device";
  return "generic";
}

function App() {
  const [session, setSession] = useState(initialSession);
  const sessionRef = useRef(initialSession);

  const [userName, setUserName] = useState("");
  const [isPremium, setIsPremium] = useState(false);

  const [player, setPlayer] = useState(null);
  const [deviceId, setDeviceId] = useState("");
  const [connectedDeviceId, setConnectedDeviceId] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [tracks, setTracks] = useState([]);
  const [playerState, setPlayerState] = useState(null);

  const [searchLoading, setSearchLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "info", text: "" });
  const [volume, setVolume] = useState(50);

  const [playbackLoading, setPlaybackLoading] = useState(false);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const setStatus = useCallback((type, text) => {
    setMessage({ type, text });
  }, []);

  const clearStatus = useCallback(() => {
    setMessage((current) => ({ ...current, text: "" }));
  }, []);

  const ensureFreshToken = useCallback(async () => {
    const current = sessionRef.current;
    if (!current?.access_token) {
      setStatus("error", "No active Spotify session. Please log in.");
      return null;
    }

    if (!isTokenExpired(current)) {
      return current.access_token;
    }

    try {
      const refreshed = await refreshAccessToken(current.refresh_token);
      saveAuthSession(refreshed);
      setSession(refreshed);
      setStatus("info", "Session refreshed.");
      return refreshed.access_token;
    } catch (err) {
      setStatus("error", "Session expired. Please log in again.");
      clearAuthSession();
      setSession(null);
      return null;
    }
  }, [setStatus]);

  const logout = useCallback(() => {
    if (player) {
      destroyPlayer(player);
      setPlayer(null);
    }
    clearAuthSession();
    setSession(null);
    setUserName("");
    setIsPremium(false);
    setTracks([]);
    setSearchQuery("");
    setPlayerState(null);
    setDeviceId("");
    setConnectedDeviceId("");
    setStatus("info", "Logged out.");
  }, [player, setStatus]);

  const handleSearchCallback = useCallback(
    async (event) => {
      event.preventDefault();
      clearStatus();
      if (!searchQuery.trim()) return;
      if (!sessionRef.current) {
        setStatus("error", "Log in first to search.");
        return;
      }

      setSearchLoading(true);
      try {
        const token = await ensureFreshToken();
        if (!token) return;
        const results = await searchTracks(token, searchQuery);
        setTracks(results);
      } catch (err) {
        if (err.status === 401) {
          setStatus("error", "Session expired. Please log in again.");
          logout();
        } else {
          setStatus("error", `Search failed: ${err.message}`);
        }
      } finally {
        setSearchLoading(false);
      }
    },
    [searchQuery, clearStatus, ensureFreshToken, logout, setStatus],
  );

  const handlePlaySelection = useCallback(
    async (uri) => {
      clearStatus();
      setPlaybackLoading(true);
      if (
        !sessionRef.current ||
        !isPremium ||
        !deviceId ||
        !connectedDeviceId
      ) {
        setStatus(
          "error",
          "No active web playback device. Login, wait for device ready, then retry.",
        );
        setPlaybackLoading(false);
        return;
      }

      try {
        const token = await ensureFreshToken();
        if (!token) return;

        await transferPlaybackToDevice(token, deviceId);
        await playUrisOnDevice(token, { deviceId, uris: [uri] });
        setConnectedDeviceId(deviceId);
      } catch (err) {
        const category = deriveErrorType(err.message);
        if (category === "token") {
          setStatus("error", "Session expired. Please log in again.");
          logout();
        } else if (category === "autoplay") {
          setStatus(
            "warning",
            "Playback blocked by browser autoplay rules. Start with a user click.",
          );
        } else if (category === "device") {
          setStatus(
            "error",
            "Active web device not ready yet. Wait a second and retry.",
          );
        } else if (category === "premium") {
          setStatus(
            "error",
            "Your account is not Premium. Playback is premium-only.",
          );
        } else {
          setStatus("error", `Could not start playback: ${err.message}`);
        }
      } finally {
        setPlaybackLoading(false);
      }
    },
    [clearStatus, deviceId, ensureFreshToken, isPremium, logout, setStatus],
  );

  const handleTogglePlay = useCallback(async () => {
    if (!player || !connectedDeviceId) {
      setStatus("error", "No active web playback device.");
      return;
    }

    try {
      await player.togglePlay();
    } catch (err) {
      setStatus("error", err.message || "Could not toggle playback.");
    }
  }, [connectedDeviceId, player, setStatus]);

  const handlePrev = useCallback(async () => {
    if (!player) return;
    try {
      await player.previousTrack();
    } catch (err) {
      setStatus("error", err.message || "Could not skip previous.");
    }
  }, [player, setStatus]);

  const handleNext = useCallback(async () => {
    if (!player) return;
    try {
      await player.nextTrack();
    } catch (err) {
      setStatus("error", err.message || "Could not skip next.");
    }
  }, [player, setStatus]);

  const handleSeek = useCallback(
    async (value) => {
      if (!player || !playerState?.track) return;
      try {
        await player.seek(value);
      } catch (err) {
        setStatus("error", err.message || "Seek failed.");
      }
    },
    [player, playerState, setStatus],
  );

  const handleVolume = useCallback(
    async (value) => {
      setVolume(value);
      if (!player) return;

      try {
        await player.setVolume(value / 100);
      } catch (err) {
        setStatus("error", err.message || "Volume update failed.");
      }
    },
    [player, setStatus],
  );

  const onPlayerStateChange = useCallback((state) => {
    if (!state) {
      setPlayerState(null);
      return;
    }

    const track = buildReadableTrack(state);
    setPlayerState({
      track,
      paused: state.paused,
      position_ms: state.position,
      duration_ms: track?.duration_ms || 0,
    });
  }, []);

  const onPlayerError = useCallback(
    (payload) => {
      const errorType = deriveErrorType(payload?.message);
      if (errorType === "token") {
        setStatus("error", "Authentication for player expired. Refreshing...");
        return;
      }
      if (errorType === "autoplay") {
        setStatus(
          "warning",
          "Browser blocked autoplay. Interact with page controls once and retry.",
        );
        return;
      }
      setStatus("error", payload?.message || "Playback SDK error.");
    },
    [setStatus],
  );

  const login = useCallback(async () => {
    setBusy(true);
    setStatus("info", "Preparing Spotify authorization flow...");
    try {
      if (!SPOTIFY_CLIENT_ID) {
        setStatus("error", "Missing Spotify client ID.");
        setBusy(false);
        return;
      }
      const { authUrl, state, codeVerifier } = await buildAuthRedirect();
      persistPkceState({ state, codeVerifier });
      window.location.assign(authUrl);
    } catch (err) {
      setStatus("error", err.message || "Failed to start login.");
      setBusy(false);
    }
  }, [setStatus]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (!code) {
      return;
    }

    (async () => {
      const saved = consumePkceState();
      if (!saved) {
        setStatus("error", "Missing PKCE state. Restart login.");
        return;
      }

      if (saved.state !== state) {
        setStatus("error", "Invalid OAuth state. Restart login for security.");
        return;
      }

      try {
        const newSession = await exchangeAuthCode(code, saved.codeVerifier);
        saveAuthSession(newSession);
        setSession(newSession);
        setStatus("info", "Login successful.");
      } catch (err) {
        setStatus("error", err.message || "Could not complete login.");
      } finally {
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
        setBusy(false);
      }
    })();
  }, [setStatus]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      if (!session?.access_token) {
        setUserName("");
        setIsPremium(false);
        return;
      }

      try {
        const token = await ensureFreshToken();
        if (!token || !mounted) return;
        const profile = await getCurrentProfile(token);
        if (!mounted) return;
        setUserName(profile?.display_name || profile?.id || "Unknown user");
        setIsPremium(profile?.product === "premium");
        if (profile?.product !== "premium") {
          setStatus(
            "error",
            "Playback requires Spotify Premium. You can still search tracks.",
          );
        } else {
          clearStatus();
        }
      } catch (err) {
        if (err.status === 401) {
          setStatus("error", "Session expired. Please log in again.");
          logout();
        } else {
          setStatus("error", err.message || "Failed to read profile.");
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [session, ensureFreshToken, clearStatus, logout, setStatus]);

  useEffect(() => {
    if (!session || !isPremium) {
      if (player) {
        destroyPlayer(player);
        setPlayer(null);
      }
      setConnectedDeviceId("");
      setDeviceId("");
      return;
    }

    if (player) return;
    let activePlayer = null;

    const initPlayer = async () => {
      try {
        activePlayer = await createPlayer({
          name: SPOTIFY_PLAYER_NAME,
          getOAuthToken: async () => {
            const token = await ensureFreshToken();
            return token || "";
          },
          onReady: async (id) => {
            setDeviceId(id);
            setConnectedDeviceId(id);
            setStatus("info", "Web playback device ready.");
            try {
              const token = await ensureFreshToken();
              if (!token) return;
              await transferPlaybackToDevice(token, id);
            } catch (err) {
              setStatus(
                "warning",
                "Connected, but transfer to web device failed. You can still use search.",
              );
            }
          },
          onNotReady: () => {
            setConnectedDeviceId("");
            setStatus("warning", "Device disconnected.");
          },
          onState: onPlayerStateChange,
          onDeviceError,
        });

        setPlayer(activePlayer);
      } catch (err) {
        setStatus("error", err.message || "Could not init Spotify player.");
      }
    };

    initPlayer();

    return () => {
      if (activePlayer) {
        destroyPlayer(activePlayer);
      }
    };
  }, [
    session,
    isPremium,
    player,
    onPlayerStateChange,
    onPlayerError,
    ensureFreshToken,
    setStatus,
  ]);

  return (
    <main className="page">
      <section className="stack">
        <h1>Mini Spotify Player</h1>
        <LoginPanel
          authenticated={Boolean(session?.access_token)}
          userName={userName}
          premium={isPremium}
          onLogin={login}
          onLogout={logout}
          loading={busy}
        />

        <StatusMessage type={message.type} message={message.text} />

        <SearchPanel
          query={searchQuery}
          onQueryChange={setSearchQuery}
          onSearch={handleSearchCallback}
          tracks={tracks}
          onPlayTrack={handlePlaySelection}
          disabled={searchLoading || playbackLoading}
        />

        <PlayerPanel
          connected={Boolean(connectedDeviceId)}
          state={playerState}
          onTogglePlay={handleTogglePlay}
          onPrevious={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolume={handleVolume}
          volume={volume}
        />

        <Button
          label="Refresh track/product state"
          icon="pi pi-refresh"
          severity="secondary"
          size="small"
          onClick={async () => {
            const token = await ensureFreshToken();
            if (!token) return;
            try {
              const profile = await getCurrentProfile(token);
              setIsPremium(profile?.product === "premium");
              setUserName(
                profile?.display_name || profile?.id || "Unknown user",
              );
            } catch {
              setStatus("error", "Could not refresh account state.");
            }
          }}
          aria-label="Refresh profile and playback state"
        />

        <p className="note">
          This app is Spotify-premium only, browser playback only, and does not
          cache or download audio.
        </p>
      </section>
    </main>
  );
}

export default App;
