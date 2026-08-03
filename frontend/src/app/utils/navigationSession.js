/**
 * Browser refresh / bfcache handling for the SPA.
 *
 * - Full reload (F5): clear session keys used only for in-app "return from item" flows
 *   so refresh does not mimic back-navigation (Performance Navigation API).
 * - Scroll: manual restoration — the app restores scroll via sessionStorage on PUSH/POP,
 *   not the browser's default reload scroll cache.
 * - bfcache: pageshow + persisted triggers a shared data refresh.
 */

/** sessionStorage keys that only apply to SPA back/return navigation, not user prefs */
const TRANSIENT_NAVIGATION_KEYS = [
  'sfsu-marketplace-scroll',
  'sfsu-marketplace-wishlist-scroll',
  'about-scroll-position',
  'dashboardReturnToListings',
  'dashboardReturnToConversation',
  'dashboardScrollPosition',
  'dashboardSortField',
  'dashboardSortOrder',
  'dashboardRestoreBuyerSeller',
  'conversationItemId',
  'conversationOtherUserId',
  'conversationOtherUserName',
  'conversationThreadScrollPosition',
  'dashboardConversationOpenNonce',
  'dashboardConversationReturnGeneration',
  'fromWishlist',
  'fromDashboardWishlist',
  'fromAdmin',
  'sfsu-marketplace-admin-scroll',
  'itemDetailReturnPath',
];

export function getPageNavigationType() {
  if (typeof performance === 'undefined') return 'navigate';
  const [entry] = performance.getEntriesByType('navigation');
  return entry?.type ?? 'navigate';
}

export function isHardReload() {
  return getPageNavigationType() === 'reload';
}

export function clearTransientNavigationState() {
  if (typeof sessionStorage === 'undefined') return;
  for (const key of TRANSIENT_NAVIGATION_KEYS) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* quota / private mode */
    }
  }
}

export function configureScrollRestoration() {
  if (typeof history === 'undefined' || !('scrollRestoration' in history)) return;
  history.scrollRestoration = 'manual';
}

/** Run synchronously before React mounts (see main.jsx). */
export function bootstrapNavigationSession() {
  configureScrollRestoration();
  if (isHardReload()) {
    clearTransientNavigationState();
  }
}

/** Re-sync after back/forward cache restore when the document was frozen. */
export function bindBFCacheRestore(handler) {
  if (typeof window === 'undefined') return () => {};
  const onPageShow = (event) => {
    if (event.persisted) handler();
  };
  window.addEventListener('pageshow', onPageShow);
  return () => window.removeEventListener('pageshow', onPageShow);
}

export { hasPendingConversationReturn } from './dashboardConversationReturn';

export function hasPendingScrollRestore(pathname) {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    switch (pathname) {
      case '/':
        return sessionStorage.getItem('sfsu-marketplace-scroll') != null;
      case '/wishlist':
        return sessionStorage.getItem('sfsu-marketplace-wishlist-scroll') != null;
      case '/dashboard':
        return (
          sessionStorage.getItem('dashboardReturnToListings') === 'true' ||
          sessionStorage.getItem('dashboardReturnToConversation') === 'true' ||
          sessionStorage.getItem('dashboardScrollPosition') != null
        );
      case '/admin':
        return (
          sessionStorage.getItem('fromAdmin') === 'true' ||
          sessionStorage.getItem('sfsu-marketplace-admin-scroll') != null
        );
      case '/about':
        return sessionStorage.getItem('about-scroll-position') != null;
      default:
        return false;
    }
  } catch {
    return false;
  }
}
