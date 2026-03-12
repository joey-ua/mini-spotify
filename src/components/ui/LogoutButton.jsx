import { IconButton } from './IconButton';
import { LogoutIcon } from './LogoutIcon';

import { useSpotifyContext } from '../../App';

export const LogoutButton = () => {
  const { logout, isAuthenticated } = useSpotifyContext();

  if (!isAuthenticated) {
    return null;
  }

  return (
    <IconButton onClick={logout} title="Logout">
      <LogoutIcon />
    </IconButton>
  );
};
