import { Logo, PrimaryButton } from './';

export const LoginScreen = ({ onLogin, isLoading, disabled, hasSession, message }) => (
  <div className="flex h-full flex-col gap-8 items-center justify-center bg-black px-8 text-center">
    <Logo className="w-100" />

    {message ? <p className="max-w-sm text-sm text-zinc-300">{message}</p> : null}

    {hasSession ? (
      <p className="text-sm text-zinc-400">You are already signed in.</p>
    ) : (
      <PrimaryButton onClick={onLogin} disabled={disabled || isLoading} className="w-100">
        {isLoading ? 'Connecting…' : 'Login with Spotify'}
      </PrimaryButton>
    )}
  </div>
);
