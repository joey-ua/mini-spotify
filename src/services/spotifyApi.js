import { SPOTIFY_API_BASE } from "../config/spotify";

async function parseResponse(res) {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (res.status === 401) {
    const err = new Error(data?.error_description || "Token expired");
    err.status = 401;
    throw err;
  }

  if (!res.ok) {
    const err = new Error(
      data?.error?.message || data?.error || `Request failed (${res.status})`,
    );
    err.status = res.status;
    throw err;
  }

  return data;
}

export async function apiGet(endpoint, token) {
  const res = await fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(res);
}

export async function apiPut(endpoint, token, body) {
  const res = await fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body || {}),
  });
  if (res.status === 204) return null;
  return parseResponse(res);
}

export async function searchTracks(token, query) {
  const data = await apiGet(
    `/search?${new URLSearchParams({ q: query, type: "track", limit: 10 }).toString()}`,
    token,
  );
  return (data?.tracks?.items || []).map((track) => ({
    id: track.id,
    name: track.name,
    artist: track.artists.map((artist) => artist.name).join(", "),
    album: track.album?.name || "",
    uri: track.uri,
    duration_ms: track.duration_ms || 0,
    image: track.album?.images?.[0]?.url || "",
  }));
}

export async function getCurrentProfile(token) {
  return apiGet("/me", token);
}

export async function getPlaybackDevices(token) {
  return apiGet("/me/player/devices", token);
}

export async function transferPlaybackToDevice(token, deviceId, play = false) {
  return apiPut("/me/player", token, {
    device_ids: [deviceId],
    play,
  });
}

export async function playUrisOnDevice(token, { deviceId, uris }) {
  const endpoint = deviceId
    ? `/me/player/play?${new URLSearchParams({ device_id: deviceId }).toString()}`
    : "/me/player/play";

  return apiPut(endpoint, token, { uris });
}
