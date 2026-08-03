import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { useWishlist } from '../contexts/wishlistContext';
import { wishlistNavLabel } from '../utils/wishlistNotifications';
import { WishlistNavHeart } from './wishlistNavHeart';
import { fetchMyListings, fetchMessages } from '../services/api';
import { onNewMessage, onMessageDeleted } from '../services/socket';
import {
  applyListingAlertTransition,
  computeNavbarDashboardNotificationCount,
  DASHBOARD_NOTIFICATIONS_UPDATED_EVENT,
  seedListingStatusSnapshot,
  SEEN_APPROVALS_STORAGE_KEY,
  SEEN_REJECTIONS_STORAGE_KEY,
} from '../utils/alertCount';
import { subscribeLiveRefresh } from '../utils/liveRefresh';
import { subscribeListingUpdates } from '../utils/listingLiveUpdates';
import { Button } from './ui/button';
import { User, LogOut, ShieldCheck, Menu, X } from 'lucide-react';

export const Navigation = () => {
  const { user, logout, hasCapability } = useAuth();
  const { wishlistNotificationCount } = useWishlist();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const navLink = (path, exact = false) => {
    const active = exact ? pathname === path : pathname.startsWith(path);
    return `text-base font-bold transition-colors ${active
      ? 'text-[#DCAE27] underline underline-offset-4 decoration-[#DCAE27]'
      : 'text-[#442C8B] hover:text-[#DCAE27]'}`;
  };
  const canAccessAdmin = hasCapability('canAccessAdmin');
  const canUseDashboard = hasCapability('canUseDashboard');
  const canPostItems = hasCapability('canPostItems');
  const canUseWishlist = hasCapability('canUseWishlist');

  const [dashboardNotificationCount, setDashboardNotificationCount] = React.useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const clearConversationState = () => {
    sessionStorage.removeItem('conversationItemId');
    sessionStorage.removeItem('conversationOtherUserId');
    sessionStorage.removeItem('conversationOtherUserName');
    sessionStorage.removeItem('conversationThreadScrollPosition');
  };

  const clearAdminSessionState = () => {
    sessionStorage.removeItem('sfsu-marketplace-admin-scroll');
    sessionStorage.removeItem('sfsu-marketplace-admin-tab');
    sessionStorage.removeItem('sfsu-marketplace-admin-tab-name');
    sessionStorage.removeItem('sfsu-marketplace-admin-pending-sort');
    sessionStorage.removeItem('sfsu-marketplace-admin-approved-sort');
    sessionStorage.removeItem('fromAdmin');
  };

  const refreshDashboardNotifications = React.useCallback(() => {
    if (!user) {
      setDashboardNotificationCount(0);
      return;
    }

    Promise.all([
      fetchMyListings(user.id).catch(() => []),
      fetchMessages(user.id).catch(() => []),
    ]).then(([items, messages]) => {
      seedListingStatusSnapshot(items);
      setDashboardNotificationCount(
        computeNavbarDashboardNotificationCount(items, messages, user.id)
      );
    });
  }, [user]);

  React.useEffect(() => {
    const onUpdated = () => refreshDashboardNotifications();
    window.addEventListener(DASHBOARD_NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    window.addEventListener('dashboardNotificationsCleared', onUpdated);
    return () => {
      window.removeEventListener(DASHBOARD_NOTIFICATIONS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('dashboardNotificationsCleared', onUpdated);
    };
  }, [refreshDashboardNotifications]);

  // Cross-tab: seen listing alerts or legacy clear marker
  React.useEffect(() => {
    const handler = (e) => {
      if (
        e.key === SEEN_REJECTIONS_STORAGE_KEY ||
        e.key === SEEN_APPROVALS_STORAGE_KEY ||
        e.key === 'sfsu-notifications-last-cleared'
      ) {
        refreshDashboardNotifications();
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, [refreshDashboardNotifications]);

  React.useEffect(() => {
    if (!user) return;

    const unsubscribeNew = onNewMessage(() => {
      refreshDashboardNotifications();
    });
    const unsubscribeDeleted = onMessageDeleted(() => {
      refreshDashboardNotifications();
    });

    return () => {
      unsubscribeNew();
      unsubscribeDeleted();
    };
  }, [user, refreshDashboardNotifications]);

  React.useEffect(() => {
    if (!user) {
      setDashboardNotificationCount(0);
      return;
    }

    const unregisterLive = subscribeLiveRefresh(
      'nav-dashboard',
      refreshDashboardNotifications
    );
    const unregisterListing = subscribeListingUpdates((patch) => {
      applyListingAlertTransition(patch);
      refreshDashboardNotifications();
    }, {
      debounceMs: 300,
    });

    return () => {
      unregisterListing();
      unregisterLive();
    };
  }, [user, refreshDashboardNotifications]);

  const handleLogout = () => {
    // Clear all sessionStorage FIRST before anything else
    sessionStorage.clear();
    
    // Clear localStorage user data
    logout();
    
    // Force navigate to homepage with window.location for complete reset
    window.location.href = '/';
  };

  const handleDashboardClick = () => {
    // Clear all dashboard-related sessionStorage when navigating from nav
    sessionStorage.removeItem('dashboardScrollPosition');
    sessionStorage.removeItem('dashboardReturnToListings');
    sessionStorage.removeItem('dashboardReturnToConversation');
    sessionStorage.removeItem('dashboardSortField');
    sessionStorage.removeItem('dashboardSortOrder');
    sessionStorage.removeItem('dashboardRestoreBuyerSeller');
    clearConversationState();
    // Scroll to top
    window.scrollTo(0, 0);
  };

  const clearWishlistSessionState = () => {
    sessionStorage.removeItem('sfsu-marketplace-wishlist-scroll');
    sessionStorage.removeItem('fromWishlist');
  };

  const handleWishlistClick = (e) => {
    clearWishlistSessionState();
    if (window.location.pathname === '/wishlist') {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('wishlistNavReset'));
    }
    window.scrollTo(0, 0);
  };

  const handleBrowseClick = (e) => {
    e.preventDefault();
    if (window.location.pathname !== '/') {
      // Clear sessionStorage when navigating from another page
      sessionStorage.removeItem('sfsu-marketplace-filters');
      sessionStorage.removeItem('sfsu-marketplace-scroll');
      sessionStorage.removeItem('sfsu-marketplace-page');
      sessionStorage.removeItem('dashboardScrollPosition');
      sessionStorage.removeItem('dashboardReturnToListings');
      sessionStorage.removeItem('dashboardReturnToConversation');
      sessionStorage.removeItem('dashboardSortField');
      sessionStorage.removeItem('dashboardSortOrder');
      sessionStorage.removeItem('dashboardRestoreBuyerSeller');
      clearConversationState();
      navigate('/');
    }
    // Always scroll to top
    window.scrollTo(0, 0);
  };

  const handleLogoClick = (e) => {
    e.preventDefault();
    if (window.location.pathname !== '/') {
      // Clear sessionStorage when navigating from another page
      sessionStorage.removeItem('sfsu-marketplace-filters');
      sessionStorage.removeItem('sfsu-marketplace-scroll');
      sessionStorage.removeItem('sfsu-marketplace-page');
      sessionStorage.removeItem('dashboardReturnToListings');
      sessionStorage.removeItem('dashboardReturnToConversation');
      sessionStorage.removeItem('dashboardSortField');
      sessionStorage.removeItem('dashboardSortOrder');
      sessionStorage.removeItem('dashboardScrollPosition');
      sessionStorage.removeItem('dashboardRestoreBuyerSeller');
      clearConversationState();
      navigate('/');
    }
    // Always scroll to top
    window.scrollTo(0, 0);
  };

  const handleAdminLogoClick = (e) => {
    e.preventDefault();
    // Clear admin and conversation state for a clean admin reset.
    clearAdminSessionState();
    clearConversationState();

    navigate('/admin');
    window.scrollTo(0, 0);
  };

  if (canAccessAdmin && user) {
    return (
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="bg-black text-white overflow-hidden py-2 sm:py-2.5 relative select-none">
          <div className="animate-scroll-smooth inline-flex">
            {[...Array(6)].map((_, i) => (
              <span
                key={i}
                className="flex-shrink-0 px-4 sm:px-6 md:px-8 lg:px-12 text-xs sm:text-sm md:text-base font-medium tracking-wide whitespace-nowrap"
              >
                SFSU Software Engineering Project CSC 648-848, Spring 2026, Team 10. For Demonstration Only.
              </span>
            ))}
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center justify-between gap-2 h-16 sm:gap-4">
            <Link to="/admin" className="flex shrink-0 flex-col leading-tight" onClick={handleAdminLogoClick}>
              <span className="font-bold text-lg text-gray-900 sm:text-xl">SwampMeet</span>
              <span className="text-xs font-medium text-purple-600">Admin Portal</span>
            </Link>

            <div className="flex shrink-0 items-center gap-2 md:gap-4">
              <Link to="/profile" className="hidden md:flex items-center gap-2 text-sm text-gray-700 hover:text-[#442C8B] transition-colors">
                <User className="h-4 w-4" />
                <span>{user.name}</span>
              </Link>
              <Button variant="outline" size="sm" onClick={handleLogout} className="max-md:px-2.5">
                <LogOut className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="bg-black text-white overflow-hidden py-2 sm:py-2.5 relative select-none">
        <div className="animate-scroll-smooth inline-flex">
          {[...Array(6)].map((_, i) => (
            <span 
              key={i}
              className="flex-shrink-0 px-4 sm:px-6 md:px-8 lg:px-12 text-xs sm:text-sm md:text-base font-medium tracking-wide whitespace-nowrap"
            >
              SFSU Software Engineering Project CSC 648-848, Spring 2026, Team 10. For Demonstration Only.
            </span>
          ))}
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative flex min-w-0 items-center justify-between gap-2 h-16 sm:gap-4">
          <div className="flex min-w-0 items-center gap-4 md:gap-8">
            <Link to="/" className="flex shrink-0 items-center" onClick={handleLogoClick}>
              <img src="/logo.svg" alt="SwampMeet" className="h-10 w-auto" />
            </Link>

            <div className="hidden md:flex items-center gap-4">
              <Link to="/" className={navLink('/', true)} onClick={handleBrowseClick}>
                Browse
              </Link>
              {canPostItems && (
                <Link to="/post-item" className={navLink('/post-item')}>
                  Post Item
                </Link>
              )}
              {user && canUseDashboard && (
                <Link
                  to="/dashboard"
                  className={`relative ${navLink('/dashboard')}`}
                  onClick={handleDashboardClick}
                  aria-label={dashboardNotificationCount > 0 ? `Dashboard, ${dashboardNotificationCount > 9 ? '9+' : dashboardNotificationCount} new notification${dashboardNotificationCount === 1 ? '' : 's'}` : undefined}
                >
                  Dashboard
                  {dashboardNotificationCount > 0 && (
                    <span className="absolute -top-1 -right-3 bg-red-600 text-white text-xs font-bold rounded-full h-4 w-4 flex items-center justify-center" aria-hidden="true">
                      {dashboardNotificationCount > 9 ? '9+' : dashboardNotificationCount}
                    </span>
                  )}
                </Link>
              )}
              {canAccessAdmin && (
                <Link to="/admin" className={`${navLink('/admin')} flex items-center gap-1`}>
                  <ShieldCheck className="h-4 w-4" />
                  Admin
                </Link>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-4">
            {user ? (
              <>
                {canUseWishlist && (
                  <Link
                    to="/wishlist"
                    className="hidden text-gray-700 hover:text-[#442C8B] transition-colors md:inline-flex"
                    title={wishlistNavLabel(wishlistNotificationCount)}
                    aria-label={wishlistNavLabel(wishlistNotificationCount)}
                    onClick={handleWishlistClick}
                  >
                    <WishlistNavHeart count={wishlistNotificationCount} />
                  </Link>
                )}
                <Link to="/profile" className="hidden md:flex items-center gap-2 text-sm text-gray-700 hover:text-[#442C8B] transition-colors">
                  <User className="h-4 w-4" />
                  <span>{user.name}</span>
                </Link>
                <Button variant="outline" size="sm" onClick={handleLogout} className="hidden md:inline-flex">
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" className="max-md:px-2.5" asChild>
                  <Link to="/login">Login</Link>
                </Button>
                <Button size="sm" className="max-md:px-2.5" asChild>
                  <Link to="/register">Register</Link>
                </Button>
              </>
            )}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="md:hidden -mr-1 rounded-md p-2 text-gray-700 hover:bg-gray-100"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-100 pb-4 pt-3 flex flex-col gap-3">
            <Link to="/" className="text-sm text-base font-bold transition-colors text-[#442C8B] hover:text-[#DCAE27]" onClick={(e) => { handleBrowseClick(e); setMobileMenuOpen(false); }}>
              Browse
            </Link>
            {canPostItems && (
              <Link to="/post-item" className="text-sm text-base font-bold transition-colors text-[#442C8B] hover:text-[#DCAE27]" onClick={() => setMobileMenuOpen(false)}>
                Post Item
              </Link>
            )}
            {user && canUseDashboard && (
              <Link
                to="/dashboard"
                className="relative text-sm text-base font-bold transition-colors text-[#442C8B] hover:text-[#DCAE27] inline-flex items-center w-fit"
                onClick={() => { handleDashboardClick(); setMobileMenuOpen(false); }}
                aria-label={dashboardNotificationCount > 0 ? `Dashboard, ${dashboardNotificationCount > 9 ? '9+' : dashboardNotificationCount} new notification${dashboardNotificationCount === 1 ? '' : 's'}` : undefined}
              >
                Dashboard
                {dashboardNotificationCount > 0 && (
                  <span className="ml-2 bg-red-600 text-white text-xs font-bold rounded-full h-4 min-w-[1rem] px-1 flex items-center justify-center" aria-hidden="true">
                    {dashboardNotificationCount > 9 ? '9+' : dashboardNotificationCount}
                  </span>
                )}
              </Link>
            )}
            {canAccessAdmin && (
              <Link to="/admin" className="text-sm text-base font-bold transition-colors text-[#442C8B] hover:text-[#DCAE27] flex items-center gap-1 w-fit" onClick={() => setMobileMenuOpen(false)}>
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
            {user && canUseWishlist && (
              <Link
                to="/wishlist"
                className="text-sm text-gray-700 hover:text-[#442C8B] inline-flex items-center gap-2 w-fit"
                aria-label={wishlistNavLabel(wishlistNotificationCount)}
                onClick={(e) => { handleWishlistClick(e); setMobileMenuOpen(false); }}
              >
                <WishlistNavHeart count={wishlistNotificationCount} sizeClassName="h-4 w-4" />
                Wishlist
              </Link>
            )}
            {user && (
              <Link to="/profile" className="text-sm text-gray-700 hover:text-[#442C8B] flex items-center gap-2" onClick={() => setMobileMenuOpen(false)}>
                <User className="h-4 w-4" />
                {user.name}
              </Link>
            )}
            {user && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-fit"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};