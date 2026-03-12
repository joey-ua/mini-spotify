import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppShell, LoginScreen } from '../components/ui';
import { useSpotifyContext } from '../App';
import { consumePkceState, exchangeAuthCode, saveAuthSession } from '../services/spotifyAuth';

const clearAuthQuery = () => {
  window.history.replaceState({}, document.title, '/login');
};

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { authBusy, hasSession, login, setAuthSession } = useSpotifyContext();
  const [message, setMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const state = params.get('state');

    if (hasSession && !code) {
      navigate('/home', { replace: true });
      return;
    }

    if (!code) {
      return;
    }

    if (!state) {
      setMessage('Missing OAuth state. Restart login.');
      clearAuthQuery();
      return null;
    }

    const finishLogin = async () => {
      try {
        const saved = consumePkceState();
        if (!saved) {
          setMessage('Missing PKCE state. Restart login.');
          clearAuthQuery();
          return;
        }

        if (saved.state !== state) {
          setMessage('Invalid OAuth state. Restart login.');
          clearAuthQuery();
          return;
        }

        const newSession = await exchangeAuthCode(code, saved.codeVerifier);
        saveAuthSession(newSession);
        setAuthSession?.(newSession);
        navigate('/home', { replace: true });
      } catch {
        setMessage('Login failed. Please retry.');
        clearAuthQuery();
      }
    };

    finishLogin();
  }, [hasSession, location.search, navigate, setAuthSession]);

  return (
    <AppShell currentTab="home" mutedChrome>
      <LoginScreen onLogin={login} isLoading={authBusy} disabled={authBusy} hasSession={hasSession} message={message} />
    </AppShell>
  );
};
