import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../contexts/authContext';

export const AuthenticatedRoute = () => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
};

export const AdminOnlyRoute = () => {
  const { user, hasCapability } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!hasCapability('canAccessAdmin')) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export const NonAdminRoute = () => {
  const { hasCapability } = useAuth();

  if (hasCapability('canAccessAdmin')) {
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
};

export const MarketplaceUserRoute = () => {
  const { user, hasCapability } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!hasCapability('canUseDashboard')) {
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
};
