import { Navigate, Route, Routes } from 'react-router-dom';
import { useSpotifyContext } from './App';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PlayerPage } from './pages/PlayerPage';

const ProtectedRoute = ({ children }) => {
  const { hasSession } = useSpotifyContext();

  if (!hasSession) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export const AppRouter = () => (
  <Routes>
    <Route path="/" element={<LoginPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route
      path="/home"
      element={
        <ProtectedRoute>
          <HomePage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/favorites"
      element={
        <ProtectedRoute>
          <FavoritesPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/player"
      element={
        <ProtectedRoute>
          <PlayerPage />
        </ProtectedRoute>
      }
    />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);
