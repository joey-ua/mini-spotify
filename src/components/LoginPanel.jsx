import { Button } from 'primereact/button';

export const LoginPanel = ({ authenticated, userName, premium, onLogin, onLogout, loading }) => {
  if (authenticated) {
    return (
      <section className="panel">
        <div className="info-row">
          <strong>{userName || 'Connected account'}</strong>
          <span>{premium ? 'Premium' : 'Non-premium'}</span>
        </div>
        <Button
          label="Logout"
          icon="pi pi-sign-out"
          onClick={onLogout}
          severity="secondary"
          size="small"
          disabled={loading}
          aria-label="Log out of Spotify"
        />
      </section>
    );
  }

  return (
    <section className="panel">
      <Button
        label="Login with Spotify"
        icon="pi pi-spotify"
        onClick={onLogin}
        loading={loading}
        disabled={loading}
        aria-label="Login with Spotify"
      />
    </section>
  );
};
