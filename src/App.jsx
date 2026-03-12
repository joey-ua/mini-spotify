import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { SPOTIFY_CLIENT_ID, SPOTIFY_PLAYER_NAME } from './config/spotify';
import {
  buildAuthRedirect,
  clearAuthSession,
  isTokenExpired,
  loadAuthSession,
  persistPkceState,
  refreshAccessToken,
  saveAuthSession,
} from './services/spotifyAuth';
import {
  getAlbumDetails,
  getCurrentProfile,
  getPlaybackDevices,
  playContextOnDevice,
  searchAlbums,
  transferPlaybackToDevice,
} from './services/spotifyApi';
import { createPlayer, destroyPlayer } from './services/spotifyPlayer';
import { useToast } from './components/ToastProvider';

const STORAGE_KEY_LIBRARY = 'mini_spotify_library_v1';
const FULL_VOLUME = 1;

const normalizeLibraryAlbum = (album) => {
  if (!album) return null;
  return {
    id: album.id,
    uri: album.uri || '',
    name: album.name || album.title || 'Unknown album',
    title: album.title || album.name || 'Unknown album',
    artist: album.artist || 'Unknown artist',
    year: album.year || null,
    image: album.image || '',
    total_tracks: album.total_tracks || 0,
  };
};

const loadLibraryFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LIBRARY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(Boolean).map(normalizeLibraryAlbum);
  } catch {
    return [];
  }
};

const persistLibraryToStorage = (library) => {
  localStorage.setItem(STORAGE_KEY_LIBRARY, JSON.stringify(library));
};

export const SpotifyContext = createContext(null);

export const useSpotifyContext = () => useContext(SpotifyContext);

const initialSession = loadAuthSession();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const buildReadableTrack = (state) => {
  if (!state?.track_window?.current_track) {
    return null;
  }

  const track = state.track_window.current_track;
  return {
    name: track.name,
    artist: track.artists?.map((a) => a.name).join(', ') || 'Unknown Artist',
    album: track.album?.name || '',
    duration_ms: track.duration_ms,
    uri: track.uri,
  };
};

const debugEvent = (type, payload) => {
  console.info(`[spotify-debug:${type}]`, payload ?? '');
};

const classifyError = (message = '') => {
  const text = message.toLowerCase();
  if (text.includes('token') || text.includes('401')) return 'token';
  if (text.includes('autoplay') || text.includes('user interaction')) return 'autoplay';
  if (text.includes('premium') || text.includes('restricted')) return 'premium';
  if (text.includes('market') || text.includes('available in your country')) return 'market';
  if (text.includes('device') || text.includes('inactive') || text.includes('not found')) return 'device';
  return 'generic';
};

const sdkErrorHint = (type) => {
  switch (type) {
    case 'authentication_error':
      return 'token';
    case 'account_error':
      return 'account';
    case 'playback_error':
      return 'playback';
    case 'initialization_error':
      return 'init';
    default:
      return 'generic';
  }
};

const toSafeMessage = (err) => err?.message || String(err);

const isAutoplayBlockedMessage = (message = '') => {
  const text = message.toLowerCase();
  return text.includes('autoplay') || text.includes('blocked') || text.includes('user interaction');
};

const buildLibraryItem = (album) => {
  if (!album) return null;
  return {
    ...album,
    title: album.title || album.name || 'Unknown album',
    artist: album.artist || 'Unknown artist',
    year: album.year || null,
    image: album.image || '',
    name: album.name || album.title || 'Unknown album',
  };
};

const App = ({ children }) => {
  const showToast = useToast();
  const [session, setSession] = useState(initialSession);
  const sessionRef = useRef(initialSession);
  const playerRef = useRef(null);
  const readyWaiterRef = useRef(null);
  const bootstrapRef = useRef(null);

  const [userName, setUserName] = useState('');
  const [isPremium, setIsPremium] = useState(false);

  const [player, setPlayer] = useState(null);
  const [albums, setAlbums] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [selectedAlbumTracks, setSelectedAlbumTracks] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [playerState, setPlayerState] = useState(null);
  const [deviceId, setDeviceId] = useState('');

  const [searchLoading, setSearchLoading] = useState(false);
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [library, setLibrary] = useState(() => loadLibraryFromStorage());
  const playbackCommandRef = useRef(0);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    persistLibraryToStorage(library);
  }, [library]);

  const notify = useCallback(
    (severity, message, summary = 'Spotify') => {
      showToast?.(severity === 'warning' ? 'warn' : severity, summary, message);
    },
    [showToast]
  );

  const enforceFullVolume = useCallback(async () => {
    if (!playerRef.current) return null;
    try {
      await playerRef.current.setVolume(FULL_VOLUME);
    } catch (err) {
      debugEvent('sdk.volume.failed', { message: toSafeMessage(err) });
    }
  }, []);

  const waitForReadyDeviceEvent = useCallback(() => {
    if (deviceId) {
      return Promise.resolve(deviceId);
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (readyWaiterRef.current) {
          readyWaiterRef.current = null;
        }
        reject(new Error('Web Playback SDK ready event timeout.'));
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
  }, [deviceId]);

  const ensureFreshToken = useCallback(async () => {
    const current = sessionRef.current;
    if (!current?.access_token) {
      notify('error', 'No active Spotify session. Please log in.');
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
      notify('error', 'Session expired. Please log in again.');
      clearAuthSession();
      setSession(null);
      return null;
    }
  }, [notify]);

  const clearPlayerState = useCallback(() => {
    setPlayer(null);
    playerRef.current = null;
    setDeviceId('');
    bootstrapRef.current = null;
  }, []);

  const replaceSession = useCallback((nextSession) => {
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, []);

  const addToLibrary = useCallback((album) => {
    setLibrary((current) => {
      if (!album?.id) return current;
      const next = buildLibraryItem(album);
      if (current.some((item) => item.id === album.id)) {
        return current;
      }
      return [next, ...current].slice(0, 50);
    });
  }, []);

  const logout = useCallback(() => {
    if (playerRef.current) {
      destroyPlayer(playerRef.current);
    }
    clearPlayerState();
    clearAuthSession();
    setSession(null);
    setUserName('');
    setIsPremium(false);
    setAlbums([]);
    setSelectedAlbum(null);
    setSelectedAlbumTracks([]);
    setSearchQuery('');
    setPlayerState(null);
    notify('info', 'Logged out.');
  }, [clearPlayerState, notify]);

  const clearSelectedAlbum = useCallback(() => {
    setSelectedAlbum(null);
    setSelectedAlbumTracks([]);
  }, []);

  const waitForDeviceInConnect = useCallback(
    async (
      token,
      targetDeviceId,
      { requireActive = false, maxAttempts = 20, retryDelay = 300, allowFallbackOnTimeout = false } = {}
    ) => {
      let lastUnrestrictedMatch = null;
      for (let i = 0; i < maxAttempts; i += 1) {
        try {
          const devicesResp = await getPlaybackDevices(token);
          const devices = devicesResp?.devices || [];
          const matched = devices.find((item) => item.id === targetDeviceId);
          if (matched && !matched.is_restricted && !lastUnrestrictedMatch) {
            lastUnrestrictedMatch = matched;
          }
          debugEvent('devices.poll', {
            attempt: i + 1,
            targetDeviceId,
            found: Boolean(matched),
            active: matched?.is_active,
            restricted: matched?.is_restricted,
            size: devices.length,
          });

          if (matched && !matched.is_restricted && (!requireActive || matched.is_active)) {
            return matched;
          }
        } catch (err) {
          debugEvent('devices.poll.error', { error: toSafeMessage(err) });
          if (err?.status === 401) {
            throw err;
          }
        }

        await sleep(retryDelay);
      }
      if (allowFallbackOnTimeout && targetDeviceId) {
        if (lastUnrestrictedMatch?.id) {
          return lastUnrestrictedMatch;
        }
        return { id: targetDeviceId, provisional: true };
      }
      return null;
    },
    []
  );

  const bootstrapPlayer = useCallback(async () => {
    if (playerRef.current && deviceId) {
      const token = sessionRef.current?.access_token;
      return { player: playerRef.current, deviceId, token };
    }

    if (bootstrapRef.current) {
      debugEvent('sdk.bootstrap.pending', {
        deviceId,
        hasPlayer: Boolean(playerRef.current),
      });
      return bootstrapRef.current;
    }

    const run = async () => {
      const token = await ensureFreshToken();
      if (!token) return null;

      if (playerRef.current) {
        debugEvent('sdk.player.recreate', 'destroying stale player');
        destroyPlayer(playerRef.current);
        clearPlayerState();
      }

      notify('info', 'Loading Spotify Web Playback SDK and creating player.');
      const readyPromise = waitForReadyDeviceEvent();

      const newPlayer = await createPlayer({
        name: SPOTIFY_PLAYER_NAME,
        getOAuthToken: async () => {
          const fresh = await ensureFreshToken();
          return fresh || '';
        },
        onReady: (id) => {
          debugEvent('sdk.ready', { deviceId: id });
          setDeviceId(id);
          if (readyWaiterRef.current) {
            readyWaiterRef.current.resolve(id);
          }
          notify('info', 'Web playback device is ready.');
        },
        onNotReady: ({ device_id: id }) => {
          debugEvent('sdk.not_ready', { deviceId: id });
          if (readyWaiterRef.current) {
            readyWaiterRef.current.reject(new Error('SDK device became not ready during bootstrap.'));
          }
          if (deviceId === id) {
            setDeviceId('');
          }
          notify('warning', 'Web playback device became inactive.');
        },
        onState: (state) => {
          if (!state) {
            setPlayerState(null);
            return null;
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
          const messageText = payload?.message || 'Playback SDK error.';
          debugEvent('sdk.error', { type, message: messageText });

          const normalizedType = sdkErrorHint(type);
          if (normalizedType === 'token') {
            notify('error', 'Playback SDK auth expired. Re-log in.');
          } else if (type === 'account_error') {
            notify('error', `Account error: ${messageText}`);
          } else if (type === 'playback_error') {
            if (isAutoplayBlockedMessage(messageText)) {
              notify('warning', 'Browser blocked playback. Interact with the page and retry.');
            } else {
              notify('error', `SDK playback error: ${messageText}`);
            }
          } else if (type === 'initialization_error') {
            notify('error', `SDK init error: ${messageText}`);
          } else {
            notify('error', messageText);
          }
        },
      });

      setPlayer(newPlayer);
      playerRef.current = newPlayer;

      const readyId = await readyPromise;
      debugEvent('sdk.bootstrap.ready', { deviceId: readyId });
      await enforceFullVolume();

      const registered = await waitForDeviceInConnect(token, readyId, {
        requireActive: false,
        maxAttempts: 25,
        retryDelay: 250,
        allowFallbackOnTimeout: true,
      });

      if (!registered) {
        const reason = 'Web playback device not visible in Spotify Connect.';
        debugEvent('sdk.bootstrap.failed', { reason, readyId });
        throw new Error(reason);
      }

      setDeviceId(registered.id);
      return { player: newPlayer, deviceId: registered.id, token };
    };

    bootstrapRef.current = run();
    try {
      return await bootstrapRef.current;
    } finally {
      bootstrapRef.current = null;
    }
  }, [clearPlayerState, deviceId, ensureFreshToken, notify, waitForDeviceInConnect, waitForReadyDeviceEvent]);

  const transferToDevice = useCallback(
    async (token, targetDeviceId) => {
      debugEvent('transfer.start', { deviceId: targetDeviceId });
      const attempts = 3;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          await transferPlaybackToDevice(token, targetDeviceId, false);
          debugEvent('transfer.ok', {
            deviceId: targetDeviceId,
            attempt: attempt + 1,
          });
          return true;
        } catch (err) {
          debugEvent('transfer.failed', {
            attempt: attempt + 1,
            status: err?.status,
            message: toSafeMessage(err),
          });
          if (err?.status === 404 && attempt + 1 < attempts) {
            notify('warning', 'Transfer pending. Retrying.');
            await sleep(700);
            continue;
          }
          if (err?.status === 403 && /account|restricted|premium/i.test(toSafeMessage(err))) {
            throw new Error('Transfer blocked for this account.');
          }
          throw err;
        }
      }
      return false;
    },
    [notify]
  );

  const startContextPlaybackOnDevice = useCallback(
    async (token, targetDeviceId, contextUri, offset) => {
      const attempts = 3;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          await playContextOnDevice(token, {
            deviceId: targetDeviceId,
            context_uri: contextUri,
            offset,
          });
          notify('success', 'Playback started in browser.');
          return null;
        } catch (err) {
          debugEvent('play.failed', {
            attempt: attempt + 1,
            status: err?.status,
            message: toSafeMessage(err),
            contextUri,
          });
          if (err?.status === 404 && attempt + 1 < attempts) {
            notify('warning', 'Play request raced device activation. Re-transferring and retrying.');
            try {
              await transferToDevice(token, targetDeviceId);
            } catch {
              // continue with replay attempt
            }
            await sleep(700);
            continue;
          }
          if (err?.status === 401) {
            const refreshed = await ensureFreshToken();
            if (refreshed) {
              return startContextPlaybackOnDevice(refreshed, targetDeviceId, contextUri, offset);
            }
          }
          if (err?.status === 403 && /premium|subscription|restricted/i.test(toSafeMessage(err))) {
            throw new Error('Playback requires Premium.');
          }
          throw err;
        }
      }
      throw new Error('Unable to start playback.');
    },
    [ensureFreshToken, notify, transferToDevice]
  );

  const ensureActiveWebDevice = useCallback(
    async (token, startDeviceId) => {
      debugEvent('ensure.active.check', { deviceId: startDeviceId });
      const registered = await waitForDeviceInConnect(token, startDeviceId, {
        requireActive: false,
        maxAttempts: 8,
        retryDelay: 200,
        allowFallbackOnTimeout: true,
      });

      if (!registered) {
        debugEvent('ensure.active.failed', { deviceId: startDeviceId, reason: 'device_unavailable' });
        throw new Error('Could not find browser device in Spotify Connect.');
      }

      if (registered.id === startDeviceId && registered.is_active) {
        debugEvent('ensure.active.fast', { deviceId: startDeviceId });
        return registered.id;
      }

      if (registered.provisional || registered.id === startDeviceId) {
        debugEvent('ensure.active.likely-ready', { deviceId: startDeviceId });
      } else {
        debugEvent('ensure.active.requires-transfer', {
          deviceId: startDeviceId,
          isActive: registered.is_active,
          isRestricted: registered.is_restricted,
        });
      }

      await transferToDevice(token, startDeviceId);

      const activated = await waitForDeviceInConnect(token, startDeviceId, {
        requireActive: true,
        maxAttempts: 8,
        retryDelay: 300,
        allowFallbackOnTimeout: true,
      });

      if (activated?.is_active || activated?.provisional || activated?.id === startDeviceId) {
        if (activated?.provisional) {
          debugEvent('ensure.active.fallback', { deviceId: startDeviceId });
        } else {
          debugEvent('ensure.active.ok', { deviceId: activated.id });
        }
        return startDeviceId;
      }

      if (!activated) {
        debugEvent('ensure.active.failed', { deviceId: startDeviceId });
        throw new Error('Could not make browser device active in Spotify Connect.');
      }

      debugEvent('ensure.active.ok', { deviceId: activated.id });
      return activated.id;
    },
    [transferToDevice, waitForDeviceInConnect]
  );

  const retryPlaybackOnActiveDevice = useCallback(
    async ({ commandId, contextUri, trackOffset }) => {
      const retryToken = await ensureFreshToken();
      if (!retryToken) return null;
      const retryBootstrap = await bootstrapPlayer();
      if (!retryBootstrap) return null;

      const retryConnected = await ensureActiveWebDevice(retryToken, retryBootstrap.deviceId);
      if (commandId !== playbackCommandRef.current) return null;
      if (!retryConnected) return null;

      await startContextPlaybackOnDevice(retryToken, retryConnected, contextUri, trackOffset);
      setDeviceId(retryConnected);
      return retryConnected;
    },
    [bootstrapPlayer, ensureActiveWebDevice, ensureFreshToken, startContextPlaybackOnDevice]
  );

  const handleSearch = useCallback(
    async (query) => {
      const trimmedQuery = (query || '').trim();
      if (!trimmedQuery) return null;
      if (!sessionRef.current) {
        notify('error', 'Log in first to search.');
        return null;
      }

      setSearchLoading(true);
      try {
        const token = await ensureFreshToken();
        if (!token) return null;
        const results = await searchAlbums(token, trimmedQuery);
        setAlbums(results.map(buildLibraryItem));
        setSelectedAlbum(null);
        setSelectedAlbumTracks([]);
      } catch (err) {
        if (err?.status === 401) {
          notify('error', 'Session expired. Please log in again.');
          logout();
        } else {
          notify('error', `Search failed: ${toSafeMessage(err)}`);
        }
      } finally {
        setSearchLoading(false);
      }
    },
    [ensureFreshToken, logout, notify]
  );

  const handleSearchCallback = useCallback(
    (event) => {
      event?.preventDefault?.();
      return handleSearch(searchQuery);
    },
    [handleSearch, searchQuery]
  );

  const handleSelectAlbum = useCallback(
    async (album) => {
      if (!album?.id || !sessionRef.current) {
        notify('error', 'Select a valid album.');
        return null;
      }

      const normalizedAlbum = buildLibraryItem(album);
      setSelectedAlbum(normalizedAlbum);
      setSelectedAlbumTracks([]);
      setSearchLoading(true);

      try {
        const token = await ensureFreshToken();
        if (!token) return null;
        const details = await getAlbumDetails(token, album.id);
        setSelectedAlbum((current) =>
          current
            ? {
                ...current,
                tracks: details.tracks,
                artist: details.artist || current.artist,
                year: details.year || current.year,
                title: current.title || details.name,
                name: current.name || details.name,
                image: current.image || details.image,
                total_tracks: details.total_tracks,
              }
            : album
        );
        setSelectedAlbumTracks(details.tracks);
      } catch (err) {
        if (err?.status === 401) {
          notify('error', 'Session expired. Please log in again.');
          logout();
        } else if (isAutoplayBlockedMessage(toSafeMessage(err))) {
          notify('error', 'Could not load album tracks.');
        } else {
          notify('error', `Could not load album tracks: ${toSafeMessage(err)}`);
        }
      } finally {
        setSearchLoading(false);
      }
    },
    [ensureFreshToken, getAlbumDetails, logout, notify]
  );

  const handlePlaySelection = useCallback(
    async (album, track = null) => {
      const commandId = ++playbackCommandRef.current;
      const trackOffset = (() => {
        if (!track) return null;
        if (track.uri) return { uri: track.uri };
        if (typeof track.position === 'number') return { position: track.position };
        if (typeof track.index === 'number') return { position: track.index };
        return null;
      })();

      setPlaybackLoading(true);
      const normalizedAlbum = buildLibraryItem(album);
      const contextUri = normalizedAlbum?.uri;

      if (!sessionRef.current || !isPremium) {
        notify('error', 'No active session or non-premium account. Re-login and try again.');
        setPlaybackLoading(false);
        return null;
      }

      if (!contextUri || !contextUri.startsWith('spotify:album:')) {
        setPlaybackLoading(false);
        notify('error', 'Invalid album selection. Select an album and retry.');
        return null;
      }

      const safeReturn = (message, type = 'error') => {
        if (commandId !== playbackCommandRef.current) return null;
        if (message) notify(type, message);
      };

      try {
        const bootstrap = await bootstrapPlayer();
        if (!bootstrap) {
          safeReturn('Playback device initialization failed.');
          return null;
        }

        const currentToken = await ensureFreshToken();
        if (!currentToken) {
          safeReturn('Session expired. Please log in again.');
          return null;
        }

        const connected = await ensureActiveWebDevice(currentToken, bootstrap.deviceId);
        if (commandId !== playbackCommandRef.current) return null;
        setDeviceId(connected);
        debugEvent('play.transfer.complete', { deviceId: connected });

        addToLibrary(normalizedAlbum);

        await startContextPlaybackOnDevice(currentToken, connected, contextUri, trackOffset);
        if (commandId !== playbackCommandRef.current) return null;
      } catch (err) {
        const status = err?.status;
        const messageText = toSafeMessage(err);

        if (status === 401) {
          safeReturn('Session expired. Refreshing token and retrying once.');
          try {
            const token = await ensureFreshToken();
            if (token) {
              const bootstrap = await bootstrapPlayer();
              if (bootstrap) {
                const connected = await ensureActiveWebDevice(token, bootstrap.deviceId);
                if (commandId === playbackCommandRef.current) {
                  await startContextPlaybackOnDevice(token, connected, contextUri, trackOffset);
                  notify('info', 'Playback started in browser.');
                  setDeviceId(connected);
                }
                return null;
              }
            }
          } catch (retryErr) {
            if (retryErr?.status === 401) {
              safeReturn('Session expired. Please log in again.');
              logout();
              return null;
            }
          }
        }

        if (status === 404) {
          safeReturn('Playback endpoint still references an inactive web device. Re-syncing playback target...');
          try {
            const retryConnected = await retryPlaybackOnActiveDevice({
              commandId,
              contextUri,
              trackOffset,
            });
            if (retryConnected) {
              return null;
            }
          } catch (retryErr) {
            safeReturn(`Could not recover playback from inactive device state: ${toSafeMessage(retryErr)}`, 'error');
          }
          return null;
        }

        if (isAutoplayBlockedMessage(messageText)) {
          safeReturn('Playback blocked by browser autoplay policy. Start from a user gesture.', 'warning');
          return null;
        }

        const kind = classifyError(messageText);
        if (kind === 'device') {
          safeReturn('Playback target became unavailable. Re-checking device and retrying...');
          try {
            const retryConnected = await retryPlaybackOnActiveDevice({
              commandId,
              contextUri,
              trackOffset,
            });
            if (retryConnected) {
              return null;
            }
          } catch (retryErr) {
            safeReturn(
              `Could not recover playback from unavailable device state: ${toSafeMessage(retryErr)}`,
              retryErr?.status === 401 ? 'warning' : 'error'
            );
            return null;
          }
          safeReturn('Could not start playback on the active web playback device. Reconnect and retry.');
        } else if (kind === 'premium') {
          safeReturn('Playback requires a Premium Spotify account.');
        } else if (kind === 'market') {
          safeReturn('Album unavailable in your market.');
        } else if (kind === 'token') {
          safeReturn('Session expired. Please log in again.');
          logout();
        } else {
          safeReturn(`Could not start playback: ${messageText}`);
        }
      } finally {
        if (commandId === playbackCommandRef.current) {
          setPlaybackLoading(false);
        }
      }
    },
    [
      addToLibrary,
      bootstrapPlayer,
      ensureActiveWebDevice,
      ensureFreshToken,
      retryPlaybackOnActiveDevice,
      isPremium,
      logout,
      notify,
      startContextPlaybackOnDevice,
    ]
  );

  const handlePlay = useCallback(async () => {
    if (!player || !deviceId) {
      notify('error', 'No active web playback device.');
      return null;
    }
    if (playerState?.track && playerState?.paused === false) return null;

    try {
      if (typeof player.play === 'function') {
        await player.play();
      } else {
        await player.togglePlay();
      }
    } catch (err) {
      notify('error', toSafeMessage(err));
    }
  }, [deviceId, notify, player, playerState?.track, playerState?.paused]);

  const handlePause = useCallback(async () => {
    if (!player || !deviceId) {
      notify('error', 'No active web playback device.');
      return null;
    }
    if (playerState?.track && playerState?.paused) return null;

    try {
      if (typeof player.pause === 'function') {
        await player.pause();
      } else {
        await player.togglePlay();
      }
    } catch (err) {
      notify('error', toSafeMessage(err));
    }
  }, [deviceId, notify, player, playerState?.track, playerState?.paused]);

  const handlePrev = useCallback(async () => {
    if (!player) return null;
    try {
      await player.previousTrack();
    } catch (err) {
      notify('error', toSafeMessage(err));
    }
  }, [notify, player]);

  const handleNext = useCallback(async () => {
    if (!player) return null;
    try {
      await player.nextTrack();
    } catch (err) {
      notify('error', toSafeMessage(err));
    }
  }, [notify, player]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    const { mediaSession } = navigator;
    const track = playerState?.track;
    const hasTrack = Boolean(track?.uri);

    if (window.MediaMetadata && hasTrack) {
      mediaSession.metadata = new MediaMetadata({
        title: track?.name || 'Unknown track',
        artist: track?.artist || selectedAlbum?.artist || 'Unknown artist',
        album: track?.album || selectedAlbum?.name || 'Unknown album',
        artwork: selectedAlbum?.image
          ? [
              {
                src: selectedAlbum.image,
                sizes: '512x512',
                type: 'image/jpeg',
              },
            ]
          : [],
      });
    } else if (!hasTrack) {
      mediaSession.metadata = null;
    }

    mediaSession.playbackState = hasTrack && playerState?.track && !playerState?.paused ? 'playing' : 'paused';

    const safeSet = (action, handler) => {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // ignore unsupported actions
      }
    };

    safeSet('play', hasTrack ? handlePlay : null);
    safeSet('pause', hasTrack ? handlePause : null);
    safeSet('previoustrack', handlePrev);
    safeSet('nexttrack', handleNext);

    return () => {
      const safeClear = (action) => {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          // no-op
        }
      };

      safeClear('play');
      safeClear('pause');
      safeClear('previoustrack');
      safeClear('nexttrack');
    };
  }, [
    handleNext,
    handlePause,
    handlePlay,
    handlePrev,
    playerState?.paused,
    playerState?.track?.uri,
    selectedAlbum?.artist,
    selectedAlbum?.image,
    selectedAlbum?.name,
  ]);

  const login = useCallback(async () => {
    setBusy(true);
    notify('info', 'Preparing Spotify authorization flow...');
    try {
      if (!SPOTIFY_CLIENT_ID) {
        notify('error', 'Missing Spotify client ID.');
        setBusy(false);
        return null;
      }
      const { authUrl, state, codeVerifier } = await buildAuthRedirect();
      persistPkceState({ state, codeVerifier });
      window.location.assign(authUrl);
    } catch (err) {
      notify('error', toSafeMessage(err));
      setBusy(false);
    }
  }, [notify]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!session?.access_token) {
        setUserName('');
        setIsPremium(false);
        return;
      }

      try {
        const token = await ensureFreshToken();
        if (!token || !mounted) return;
        const profile = await getCurrentProfile(token);
        if (!mounted) return;
        setUserName(profile?.display_name || profile?.id || 'Unknown user');
        const premium = profile?.product === 'premium';
        setIsPremium(premium);
        if (!premium) {
          notify('error', 'Playback requires Spotify Premium. You can still search albums.');
        }
      } catch (err) {
        if (err.status === 401) {
          notify('error', 'Session expired. Please log in again.');
          logout();
        } else {
          notify('error', err?.message || 'Failed to read profile.');
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [ensureFreshToken, logout, session, notify]);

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
      if (playerRef.current && deviceId) return;
      if (bootstrapRef.current) return;
      try {
        const bootstrap = await bootstrapPlayer();
        if (bootstrap && !cancelled) {
          debugEvent('bootstrap.auto', {
            deviceId: bootstrap.deviceId,
          });
        }
      } catch (err) {
        if (cancelled) return;
        debugEvent('bootstrap.auto.error', { error: toSafeMessage(err) });
        notify('error', `Could not initialize playback: ${toSafeMessage(err)}`);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bootstrapPlayer, clearPlayerState, deviceId, isPremium, notify, session]);

  const playerPanelConnected = Boolean(deviceId);
  const hasSession = Boolean(session?.access_token);
  const contextValue = {
    addToLibrary,
    albums,
    authBusy: busy,
    clearPlayerState,
    handleNext,
    handlePause,
    handlePlaySelection,
    handlePrev,
    handlePlay,
    handleSearch,
    handleSearchCallback,
    handleSelectAlbum,
    hasSession,
    isAuthenticated: hasSession,
    isPlaybackReady: playerPanelConnected,
    isPremium,
    library,
    login,
    logout,
    playbackLoading,
    clearSelectedAlbum,
    player,
    playerState,
    searchLoading,
    searchQuery,
    selectedAlbum,
    selectedAlbumTracks,
    session,
    setSearchQuery,
    setAuthSession: replaceSession,
    spotifyDisplayName: userName,
    trackDuration: playerState?.duration_ms || 0,
    trackPosition: playerState?.position_ms || 0,
  };

  return <SpotifyContext.Provider value={contextValue}>{children}</SpotifyContext.Provider>;
};

export default App;
