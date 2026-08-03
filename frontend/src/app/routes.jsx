import { createBrowserRouter } from 'react-router';
import { Layout } from './components/layout';
import Home from './pages/home';
import Login from './pages/login';
import Register from './pages/register';
import ItemDetail from './pages/itemDetail';
import PostItem from './pages/postItem';
import EditItem from './pages/editItem';
import Dashboard from './pages/dashboard';
import Admin from './pages/admin';
import AboutUs from './pages/aboutUs';
import Profile from './pages/profile';
import MemberProfile from './pages/memberProfile';
import Wishlist from './pages/wishlist';
import NotFound from './pages/notFound';
import { AuthProvider } from './contexts/authContext';
import { LiveSyncProvider } from './contexts/liveSyncContext';
import { WishlistProvider } from './contexts/wishlistContext';
import { AdminOnlyRoute, AuthenticatedRoute, MarketplaceUserRoute, NonAdminRoute } from './components/routeGuards';

// Root component that wraps everything with AuthProvider and WishlistProvider
const Root = () => {
  return (
    <AuthProvider>
      <LiveSyncProvider>
        <WishlistProvider>
          <Layout />
        </WishlistProvider>
      </LiveSyncProvider>
    </AuthProvider>
  );
};

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Root,
    children: [
      { index: true, Component: Home },
      { path: 'login', Component: Login },
      { path: 'register', Component: Register },
      { path: 'item/:id', Component: ItemDetail },
      { path: 'about', Component: AboutUs },
      { path: 'about/:id', Component: MemberProfile },
      {
        Component: AuthenticatedRoute,
        children: [
          { path: 'profile', Component: Profile },
        ],
      },
      {
        Component: NonAdminRoute,
        children: [
          { path: 'post-item', Component: PostItem },
        ],
      },
      {
        Component: MarketplaceUserRoute,
        children: [
          { path: 'edit-item/:id', Component: EditItem },
          { path: 'dashboard', Component: Dashboard },
          { path: 'wishlist', Component: Wishlist },
        ],
      },
      {
        Component: AdminOnlyRoute,
        children: [
          { path: 'admin', Component: Admin },
        ],
      },
      { path: '*', Component: NotFound },
    ],
  },
]);