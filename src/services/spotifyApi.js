import { SPOTIFY_API_BASE } from '../config/spotify';

const parseResponse = async (res) => {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (res.status === 401) {
    const err = new Error(data?.error_description || 'Token expired');
    err.status = 401;
    throw err;
  }

  if (!res.ok) {
    const err = new Error(data?.error?.message || data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return data;
};

export const apiGet = async (endpoint, token) => {
  const res = await fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(res);
};

export const apiPut = async (endpoint, token, body) => {
  const res = await fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body || {}),
  });
  if (res.status === 204) return null;
  return parseResponse(res);
};

export const searchAlbums = async (token, query) => {
  const data = await apiGet(`/search?${new URLSearchParams({ q: query, type: 'album', limit: 12 }).toString()}`, token);
  return (data?.albums?.items || []).map((album) => ({
    id: album.id,
    name: album.name,
    artist: album.artists.map((artist) => artist.name).join(', '),
    year: album.release_date ? Number.parseInt(album.release_date.slice(0, 4), 10) : null,
    total_tracks: album.total_tracks || 0,
    image: album.images?.[0]?.url || '',
    uri: album.uri,
  }));
};

export const getAlbumDetails = async (token, albumId) => {
  const data = await apiGet(`/albums/${albumId}`, token);
  return {
    id: data.id,
    name: data.name,
    artist: data.artists?.map((artist) => artist.name).join(', ') || 'Unknown Artist',
    year: data.release_date ? Number.parseInt(data.release_date.slice(0, 4), 10) : null,
    total_tracks: data.total_tracks || 0,
    image: data.images?.[0]?.url || '',
    tracks:
      data.tracks?.items?.map((track, index) => ({
        id: track.id,
        name: track.name,
        artist: track.artists?.map((artist) => artist.name).join(', ') || 'Unknown Artist',
        duration_ms: track.duration_ms || 0,
        uri: track.uri || '',
        position: index,
      })) || [],
  };
};

export const getCurrentProfile = async (token) => {
  return apiGet('/me', token);
};

export const getPlaybackDevices = async (token) => {
  return apiGet('/me/player/devices', token);
};

export const transferPlaybackToDevice = async (token, deviceId, play = false) => {
  return apiPut('/me/player', token, {
    device_ids: [deviceId],
    play,
  });
};

export const playUrisOnDevice = async (token, { deviceId, uris }) => {
  const endpoint = deviceId
    ? `/me/player/play?${new URLSearchParams({ device_id: deviceId }).toString()}`
    : '/me/player/play';

  return apiPut(endpoint, token, { uris });
};

export const playContextOnDevice = async (token, { deviceId, context_uri, offset }) => {
  const endpoint = deviceId
    ? `/me/player/play?${new URLSearchParams({ device_id: deviceId }).toString()}`
    : '/me/player/play';

  const payload = { context_uri };
  if (offset != null) {
    payload.offset = offset;
  }

  return apiPut(endpoint, token, payload);
};
