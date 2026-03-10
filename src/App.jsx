import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  getPlaybackDevices,
  getAlbumDetails,
  playContextOnDevice,
  searchAlbums,
  transferPlaybackToDevice,
} from "./services/spotifyApi";
import { createPlayer, destroyPlayer } from "./services/spotifyPlayer";
import { LoginPanel } from "./components/LoginPanel";
import { PlayerPanel } from "./components/PlayerPanel";
import { SearchPanel } from "./components/SearchPanel";
import { StatusMessage } from "./components/StatusMessage";

const initialSession = loadAuthSession();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

function debugEvent(type, payload) {
  console.info(`[spotify-debug:${type}]`, payload ?? "");
}

function classifyError(message = "") {
  const text = message.toLowerCase();
  if (text.includes("token") || text.includes("401")) return "token";
  if (text.includes("autoplay") || text.includes("user interaction"))
    return "autoplay";
  if (text.includes("premium") || text.includes("restricted")) return "premium";
  if (text.includes("market") || text.includes("available in your country"))
    return "market";
  if (
    text.includes("device") ||
    text.includes("inactive") ||
    text.includes("not found")
  )
    return "device";
  return "generic";
}

function sdkErrorHint(type) {
  switch (type) {
    case "authentication_error":
      return "token";
    case "account_error":
      return "account";
    case "playback_error":
      return "playback";
    case "initialization_error":
      return "init";
    default:
      return "generic";
  }
}

function toSafeMessage(err) {
  return err?.message || String(err);
}

function isAutoplayBlockedMessage(message = "") {
  const text = message.toLowerCase();
  return (
    text.includes("autoplay") ||
    text.includes("blocked") ||
    text.includes("user interaction")
  );
}

function App() {
  const [session, setSession] = useState(initialSession);
  const sessionRef = useRef(initialSession);
  const playerRef = useRef(null);
  const readyWaiterRef = useRef(null);
  const bootstrapRef = useRef(null);

  const [userName, setUserName] = useState("");
  const [isPremium, setIsPremium] = useState(false);

  const [player, setPlayer] = useState(null);
  const [albums, setAlbums] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [selectedAlbumTracks, setSelectedAlbumTracks] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [playerState, setPlayerState] = useState(null);
  const [deviceId, setDeviceId] = useState("");
  const [connectedDeviceId, setConnectedDeviceId] = useState("");
  const [volume, setVolume] = useState(50);

  const [searchLoading, setSearchLoading] = useState(false);
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "info", text: "" });
  const playbackCommandRef = useRef(0);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const setStatus = useCallback((type, text) => {
    setMessage({ type, text });
  }, []);

  const clearStatus = useCallback(() => {
    setMessage((current) => ({ ...current, text: "" }));
  }, []);

  const waitForReadyDeviceEvent = useCallback(() => {
    if (connectedDeviceId || deviceId) {
      return Promise.resolve(connectedDeviceId || deviceId);
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (readyWaiterRef.current) {
          readyWaiterRef.current = null;
        }
        reject(new Error("Web Playback SDK ready event timeout."));
      }, 12_000);

      readyWaiterRef.current = {
        resolve: (resolvedId) => {
          clearTimeout(timeout);
          if (readyWaiterRef.current) {
            readyWaiterRef.current = null;
          }
          resolve(resolvedId);
        },
        reject: (reason) => {
          clearTimeout(timeout);
          if (readyWaiterRef.current) {
            readyWaiterRef.current = null;
          }
          reject(reason);
        },
      };
    });
  }, [connectedDeviceId, deviceId]);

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
      return refreshed.access_token;
    } catch {
      setStatus("error", "Session expired. Please log in again.");
      clearAuthSession();
      setSession(null);
      return null;
    }
  }, [setStatus]);

  const clearPlayerState = useCallback(() => {
    setPlayer(null);
    playerRef.current = null;
    setDeviceId("");
    setConnectedDeviceId("");
    bootstrapRef.current = null;
  }, []);

  const logout = useCallback(() => {
    if (playerRef.current) {
      destroyPlayer(playerRef.current);
    }
    clearPlayerState();
    clearAuthSession();
    setSession(null);
    setUserName("");
    setIsPremium(false);
    setAlbums([]);
    setSelectedAlbum(null);
    setSelectedAlbumTracks([]);
    setSearchQuery("");
    setPlayerState(null);
    setStatus("info", "Logged out.");
  }, [clearPlayerState, setStatus]);

  const waitForDeviceInConnect = useCallback(
    async (
      token,
      targetDeviceId,
      { requireActive = false, maxAttempts = 20, retryDelay = 300 } = {},
    ) => {
      for (let i = 0; i < maxAttempts; i += 1) {
        try {
          const devicesResp = await getPlaybackDevices(token);
          const devices = devicesResp?.devices || [];
          const matched = devices.find((item) => item.id === targetDeviceId);
          debugEvent("devices.poll", {
            attempt: i + 1,
            targetDeviceId,
            found: Boolean(matched),
            size: devices.length,
          });

          if (
            matched &&
            !matched.is_restricted &&
            (!requireActive || matched.is_active)
          ) {
            return matched;
          }
        } catch (err) {
          debugEvent("devices.poll.error", { error: toSafeMessage(err) });
          if (err?.status === 401) {
            throw err;
          }
        }

        await sleep(retryDelay);
      }
      return null;
    },
    [],
  );

  const bootstrapPlayer = useCallback(async () => {
    if (playerRef.current && connectedDeviceId) {
      const token = sessionRef.current?.access_token;
      return { player: playerRef.current, deviceId: connectedDeviceId, token };
    }

    if (bootstrapRef.current) {
      debugEvent("sdk.bootstrap.pending", {
        connectedDeviceId,
        hasPlayer: Boolean(playerRef.current),
      });
      return bootstrapRef.current;
    }

    const run = async () => {
      const token = await ensureFreshToken();
      if (!token) return null;

      if (playerRef.current) {
        debugEvent("sdk.player.recreate", "destroying stale player");
        destroyPlayer(playerRef.current);
        clearPlayerState();
      }

      setStatus(
        "info",
        "Loading Spotify Web Playback SDK and creating player.",
      );
      const readyPromise = waitForReadyDeviceEvent();

      const newPlayer = await createPlayer({
        name: SPOTIFY_PLAYER_NAME,
        getOAuthToken: async () => {
          const fresh = await ensureFreshToken();
          return fresh || "";
        },
        onReady: (id) => {
          debugEvent("sdk.ready", { deviceId: id });
          setDeviceId(id);
          setConnectedDeviceId(id);
          if (readyWaiterRef.current) {
            readyWaiterRef.current.resolve(id);
          }
          setStatus("info", "Web playback device is ready.");
        },
        onNotReady: ({ device_id: id }) => {
          debugEvent("sdk.not_ready", { deviceId: id });
          if (readyWaiterRef.current) {
            readyWaiterRef.current.reject(
              new Error("SDK device became not ready during bootstrap."),
            );
          }
          if (connectedDeviceId === id || deviceId === id) {
            setConnectedDeviceId("");
            setDeviceId("");
          }
          setStatus("warning", "Web playback device became inactive.");
        },
        onState: (state) => {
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
        },
        onDeviceError: (payload) => {
          const type = payload?.type;
          const messageText = payload?.message || "Playback SDK error.";
          debugEvent("sdk.error", { type, message: messageText });

          const normalizedType = sdkErrorHint(type);
          if (normalizedType === "token") {
            setStatus("error", "Playback SDK auth expired. Re-log in.");
          } else if (type === "account_error") {
            setStatus("error", `Account error: ${messageText}`);
          } else if (type === "playback_error") {
            if (isAutoplayBlockedMessage(messageText)) {
              setStatus(
                "warning",
                "Browser blocked playback. Interact with the page and retry.",
              );
            } else {
              setStatus("error", `SDK playback error: ${messageText}`);
            }
          } else if (type === "initialization_error") {
            setStatus("error", `SDK init error: ${messageText}`);
          } else {
            setStatus("error", messageText);
          }
        },
      });

      setPlayer(newPlayer);
      playerRef.current = newPlayer;

      const readyId = await readyPromise;
      debugEvent("sdk.bootstrap.ready", { deviceId: readyId });

      const registered = await waitForDeviceInConnect(token, readyId, {
        requireActive: false,
        maxAttempts: 25,
        retryDelay: 250,
      });

      if (!registered) {
        const reason = "Web playback device not visible in Spotify Connect.";
        debugEvent("sdk.bootstrap.failed", { reason, readyId });
        throw new Error(reason);
      }

      setConnectedDeviceId(registered.id);
      setDeviceId(registered.id);
      return { player: newPlayer, deviceId: registered.id, token };
    };

    bootstrapRef.current = run();
    try {
      return await bootstrapRef.current;
    } finally {
      bootstrapRef.current = null;
    }
  }, [
    clearPlayerState,
    connectedDeviceId,
    deviceId,
    ensureFreshToken,
    setStatus,
    waitForDeviceInConnect,
    waitForReadyDeviceEvent,
  ]);

  const transferToDevice = useCallback(
    async (token, targetDeviceId) => {
      debugEvent("transfer.start", { deviceId: targetDeviceId });
      const attempts = 3;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          await transferPlaybackToDevice(token, targetDeviceId, false);
          debugEvent("transfer.ok", {
            deviceId: targetDeviceId,
            attempt: attempt + 1,
          });
          return true;
        } catch (err) {
          debugEvent("transfer.failed", {
            attempt: attempt + 1,
            status: err?.status,
            message: toSafeMessage(err),
          });
          if (err?.status === 404 && attempt + 1 < attempts) {
            setStatus("warning", "Transfer pending. Retrying.");
            await sleep(700);
            continue;
          }
          if (
            err?.status === 403 &&
            /account|restricted|premium/i.test(toSafeMessage(err))
          ) {
            throw new Error("Transfer blocked for this account.");
          }
          throw err;
        }
      }
      return false;
    },
    [setStatus],
  );

  const startContextPlaybackOnDevice = useCallback(
    async (token, targetDeviceId, contextUri) => {
      const attempts = 3;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          await playContextOnDevice(token, {
            deviceId: targetDeviceId,
            context_uri: contextUri,
          });
          setStatus("info", "Playback started in browser.");
          return;
        } catch (err) {
          debugEvent("play.failed", {
            attempt: attempt + 1,
            status: err?.status,
            message: toSafeMessage(err),
            contextUri,
          });
          if (err?.status === 404 && attempt + 1 < attempts) {
            setStatus(
              "warning",
              "Play request raced device activation. Re-transferring and retrying.",
            );
            try {
              await transferToDevice(token, targetDeviceId);
            } catch {
              // Keep going with a second play attempt and surface the final error if it fails.
            }
            await sleep(700);
            continue;
          }
          if (err?.status === 401) {
            const refreshed = await ensureFreshToken();
            if (refreshed) {
              return startContextPlaybackOnDevice(
                refreshed,
                targetDeviceId,
                contextUri,
              );
            }
          }
          if (
            err?.status === 403 &&
            /premium|subscription|restricted/i.test(toSafeMessage(err))
          ) {
            throw new Error("Playback requires Premium.");
          }
          throw err;
        }
      }
      throw new Error("Unable to start playback.");
    },
    [ensureFreshToken, setStatus, transferToDevice],
  );

  const ensureActiveWebDevice = useCallback(
    async (token, startDeviceId) => {
      debugEvent("ensure.active.check", { deviceId: startDeviceId });
      const registered = await waitForDeviceInConnect(token, startDeviceId, {
        requireActive: true,
        maxAttempts: 24,
        retryDelay: 300,
      });
      if (
        registered &&
        registered.id === startDeviceId &&
        registered.is_active
      ) {
        debugEvent("ensure.active.fast", { deviceId: startDeviceId });
        return registered.id;
      }

      await transferToDevice(token, startDeviceId);

      const activated = await waitForDeviceInConnect(token, startDeviceId, {
        requireActive: true,
        maxAttempts: 24,
        retryDelay: 300,
      });
      if (!activated) {
        debugEvent("ensure.active.failed", { deviceId: startDeviceId });
        throw new Error(
          "Could not make browser device active in Spotify Connect.",
        );
      }
      debugEvent("ensure.active.ok", { deviceId: activated.id });
      return activated.id;
    },
    [waitForDeviceInConnect, transferToDevice],
  );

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
        const results = await searchAlbums(token, searchQuery);
        setAlbums(results);
        setSelectedAlbum(null);
        setSelectedAlbumTracks([]);
      } catch (err) {
        if (err?.status === 401) {
          setStatus("error", "Session expired. Please log in again.");
          logout();
        } else {
          setStatus("error", `Search failed: ${toSafeMessage(err)}`);
        }
      } finally {
        setSearchLoading(false);
      }
    },
    [clearStatus, ensureFreshToken, logout, searchQuery, setStatus],
  );

  const handleSelectAlbum = useCallback(
    async (album) => {
      if (!album?.id || !sessionRef.current) {
        setStatus("error", "Select a valid album.");
        return;
      }

      setSelectedAlbum(album);
      setSelectedAlbumTracks([]);
      setSearchLoading(true);

      try {
        const token = await ensureFreshToken();
        if (!token) return;
        const details = await getAlbumDetails(token, album.id);
        setSelectedAlbum((current) =>
          current
            ? {
                ...current,
                tracks: details.tracks,
                artist: details.artist,
                year: details.year,
                total_tracks: details.total_tracks,
              }
            : album,
        );
        setSelectedAlbumTracks(details.tracks);
      } catch (err) {
        if (err?.status === 401) {
          setStatus("error", "Session expired. Please log in again.");
          logout();
        } else if (isAutoplayBlockedMessage(toSafeMessage(err))) {
          setStatus("error", "Could not load album tracks.");
        } else {
          setStatus(
            "error",
            `Could not load album tracks: ${toSafeMessage(err)}`,
          );
        }
      } finally {
        setSearchLoading(false);
      }
    },
    [ensureFreshToken, getAlbumDetails, logout, setStatus],
  );

  const handlePlaySelection = useCallback(
    async (album) => {
      const commandId = ++playbackCommandRef.current;
      clearStatus();
      setPlaybackLoading(true);
      const contextUri = album?.uri;

      if (!sessionRef.current || !isPremium) {
        setStatus(
          "error",
          "No active session or non-premium account. Re-login and try again.",
        );
        setPlaybackLoading(false);
        return;
      }

      if (!contextUri || !contextUri.startsWith("spotify:album:")) {
        setPlaybackLoading(false);
        setStatus(
          "error",
          "Invalid album selection. Select an album and retry.",
        );
        return;
      }

      const safeReturn = (message, type = "error") => {
        if (commandId !== playbackCommandRef.current) return;
        if (message) setStatus(type, message);
      };

      try {
        const bootstrap = await bootstrapPlayer();
        if (!bootstrap) {
          safeReturn("Playback device initialization failed.", "error");
          return;
        }

        const currentToken = await ensureFreshToken();
        if (!currentToken) {
          safeReturn("Session expired. Please log in again.", "error");
          return;
        }

        const connected = await ensureActiveWebDevice(
          currentToken,
          bootstrap.deviceId,
        );
        if (commandId !== playbackCommandRef.current) return;
        setConnectedDeviceId(connected);
        setDeviceId(connected);
        debugEvent("play.transfer.complete", { deviceId: connected });

        await startContextPlaybackOnDevice(currentToken, connected, contextUri);
        if (commandId !== playbackCommandRef.current) return;
        setConnectedDeviceId(connected);
        setDeviceId(connected);
      } catch (err) {
        const status = err?.status;
        const messageText = toSafeMessage(err);

        if (status === 401) {
          safeReturn(
            "Session expired. Refreshing token and retrying once.",
            "error",
          );
          try {
            const token = await ensureFreshToken();
            if (token) {
              const bootstrap = await bootstrapPlayer();
              if (bootstrap) {
                const connected = await ensureActiveWebDevice(
                  token,
                  bootstrap.deviceId,
                );
                if (commandId === playbackCommandRef.current) {
                  await startContextPlaybackOnDevice(
                    token,
                    connected,
                    contextUri,
                  );
                  setStatus("info", "Playback started in browser.");
                  setConnectedDeviceId(connected);
                  setDeviceId(connected);
                }
                return;
              }
            }
          } catch (retryErr) {
            if (retryErr?.status === 401) {
              safeReturn("Session expired. Please log in again.", "error");
              logout();
              return;
            }
          }
        }

        if (status === 404) {
          safeReturn(
            "No active Spotify Connect web device found. Open tab with SDK player and wait for READY, then retry.",
            "error",
          );
          return;
        }

        if (isAutoplayBlockedMessage(messageText)) {
          safeReturn(
            "Playback blocked by browser autoplay policy. Start from a user gesture.",
            "warning",
          );
          return;
        }

        const kind = classifyError(messageText);
        if (kind === "device") {
          safeReturn(
            "No active web playback device registered. Wait for SDK ready and retry.",
            "error",
          );
        } else if (kind === "premium") {
          safeReturn("Playback requires a Premium Spotify account.", "error");
        } else if (kind === "market") {
          safeReturn("Album unavailable in your market.", "error");
        } else if (kind === "token") {
          safeReturn("Session expired. Please log in again.", "error");
          logout();
        } else {
          safeReturn(`Could not start playback: ${messageText}`, "error");
        }
      } finally {
        if (commandId === playbackCommandRef.current) {
          setPlaybackLoading(false);
        }
      }
    },
    [
      clearStatus,
      ensureActiveWebDevice,
      ensureFreshToken,
      isPremium,
      logout,
      setStatus,
      startContextPlaybackOnDevice,
      bootstrapPlayer,
    ],
  );

  const handleTogglePlay = useCallback(async () => {
    if (!player || !connectedDeviceId) {
      setStatus("error", "No active web playback device.");
      return;
    }

    try {
      await player.togglePlay();
    } catch (err) {
      setStatus("error", toSafeMessage(err));
    }
  }, [connectedDeviceId, player, setStatus]);

  const handlePrev = useCallback(async () => {
    if (!player) return;
    try {
      await player.previousTrack();
    } catch (err) {
      setStatus("error", toSafeMessage(err));
    }
  }, [player, setStatus]);

  const handleNext = useCallback(async () => {
    if (!player) return;
    try {
      await player.nextTrack();
    } catch (err) {
      setStatus("error", toSafeMessage(err));
    }
  }, [player, setStatus]);

  const handleSeek = useCallback(
    async (value) => {
      if (!player || !playerState?.track) return;
      try {
        await player.seek(value);
      } catch (err) {
        setStatus("error", toSafeMessage(err));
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
        setStatus("error", toSafeMessage(err));
      }
    },
    [player, setStatus],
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
      setStatus("error", toSafeMessage(err));
      setBusy(false);
    }
  }, [setStatus]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (!code) return;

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
        setStatus("error", toSafeMessage(err));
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
        const premium = profile?.product === "premium";
        setIsPremium(premium);
        if (!premium) {
          setStatus(
            "error",
            "Playback requires Spotify Premium. You can still search albums.",
          );
        } else {
          clearStatus();
        }
      } catch (err) {
        if (err.status === 401) {
          setStatus("error", "Session expired. Please log in again.");
          logout();
        } else {
          setStatus("error", err?.message || "Failed to read profile.");
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [logout, clearStatus, ensureFreshToken, setStatus, session]);

  useEffect(() => {
    if (!session || !isPremium) {
      if (playerRef.current) {
        destroyPlayer(playerRef.current);
      }
      clearPlayerState();
      return;
    }

    let cancelled = false;
    (async () => {
      if (playerRef.current && connectedDeviceId) return;
      if (bootstrapRef.current) return;
      try {
        const bootstrap = await bootstrapPlayer();
        if (bootstrap && !cancelled) {
          debugEvent("bootstrap.auto", {
            connectedDeviceId: bootstrap.deviceId,
          });
        }
      } catch (err) {
        if (cancelled) return;
        debugEvent("bootstrap.auto.error", { error: toSafeMessage(err) });
        setStatus(
          "error",
          `Could not initialize playback: ${toSafeMessage(err)}`,
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    bootstrapPlayer,
    clearPlayerState,
    isPremium,
    session,
    connectedDeviceId,
    setStatus,
  ]);

  const playerPanelConnected = useMemo(
    () => Boolean(connectedDeviceId),
    [connectedDeviceId],
  );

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
          tracks={albums}
          onSelectAlbum={handleSelectAlbum}
          onPlayTrack={handlePlaySelection}
          selectedAlbum={selectedAlbum}
          selectedAlbumTracks={selectedAlbumTracks}
          disabled={searchLoading || playbackLoading}
        />

        <PlayerPanel
          connected={playerPanelConnected}
          state={playerState}
          onTogglePlay={handleTogglePlay}
          onPrevious={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolume={handleVolume}
          volume={volume}
        />

        <Button
          label="Refresh account"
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
          This app uses Spotify Web Playback SDK + PKCE auth. Premium required.
        </p>
      </section>
    </main>
  );
}

export default App;
