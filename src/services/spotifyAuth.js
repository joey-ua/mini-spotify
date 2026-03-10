import {
  SPOTIFY_AUTH_URL,
  SPOTIFY_TOKEN_URL,
  SPOTIFY_CLIENT_ID,
  SPOTIFY_REDIRECT_URI,
  SPOTIFY_SCOPES,
} from '../config/spotify';

const AUTH_STORAGE_KEY = 'mini_spotify_auth';
const PKCE_STATE_KEY = 'mini_spotify_pkce_state';
const PKCE_VERIFIER_KEY = 'mini_spotify_pkce_verifier';

const randomString = (size) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
};

const base64UrlEncode = (bytes) => {
  const str = String.fromCharCode(...bytes);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const createCodeChallenge = async (codeVerifier) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  return base64UrlEncode(new Uint8Array(digest));
};

export const buildAuthRedirect = async () => {
  const codeVerifier = randomString(96);
  const state = randomString(24);
  const codeChallenge = await createCodeChallenge(codeVerifier);

  return {
    codeVerifier,
    state,
    authUrl:
      `${SPOTIFY_AUTH_URL}?` +
      new URLSearchParams({
        response_type: 'code',
        client_id: SPOTIFY_CLIENT_ID,
        scope: SPOTIFY_SCOPES,
        redirect_uri: SPOTIFY_REDIRECT_URI,
        code_challenge_method: 'S256',
        code_challenge: codeChallenge,
        state,
      }).toString(),
  };
};

export const persistPkceState = ({ state, codeVerifier }) => {
  localStorage.setItem(PKCE_STATE_KEY, state);
  localStorage.setItem(PKCE_VERIFIER_KEY, codeVerifier);
};

export const consumePkceState = () => {
  const state = localStorage.getItem(PKCE_STATE_KEY);
  const codeVerifier = localStorage.getItem(PKCE_VERIFIER_KEY);
  localStorage.removeItem(PKCE_STATE_KEY);
  localStorage.removeItem(PKCE_VERIFIER_KEY);

  if (!state || !codeVerifier) return null;
  return { state, codeVerifier };
};

const normalizeToken = (data, refreshTokenOverride) => {
  const now = Date.now();
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token || refreshTokenOverride,
    token_type: data.token_type || 'Bearer',
    scope: data.scope || '',
    expires_in: data.expires_in || 0,
    expires_at: now + (data.expires_in || 0) * 1000,
  };
};

const readStored = () => {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
};

export const loadAuthSession = () => {
  return readStored();
};

export const saveAuthSession = (session) => {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
};

export const clearAuthSession = () => {
  localStorage.removeItem(AUTH_STORAGE_KEY);
};

const throwAuthError = (response, body) => {
  const message = body?.error_description || body?.error || `Auth request failed (${response.status})`;
  const err = new Error(message);
  err.status = response.status;
  throw err;
};

export const exchangeAuthCode = async (code, codeVerifier) => {
  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: SPOTIFY_CLIENT_ID,
      grant_type: 'authorization_code',
      code,
      redirect_uri: SPOTIFY_REDIRECT_URI,
      code_verifier: codeVerifier,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throwAuthError(response, data);
  return normalizeToken(data);
};

export const refreshAccessToken = async (refreshToken) => {
  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: SPOTIFY_CLIENT_ID,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throwAuthError(response, data);
  return normalizeToken(data, refreshToken);
};

export const isTokenExpired = (auth) => {
  if (!auth?.expires_at) return true;
  return Date.now() >= auth.expires_at - 30_000;
};
