/** Build notice data for the wishlist page banner. */
export function buildWishlistNotice({ priceDrops = 0, unavailable = 0 }) {
  if (priceDrops <= 0 && unavailable <= 0) return null;

  return {
    priceDrops,
    unavailable,
    hint: 'Tap a listing to view or remove with the heart.',
  };
}

/** Format wishlist notification count for display (1–9, then 9+). */
export function formatWishlistNotificationCount(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n > 9) return '9+';
  return String(n);
}

/** Accessible label for the nav wishlist link when notifications are active. */
export function wishlistNavLabel(notificationCount) {
  if (notificationCount <= 0) return 'Wishlist';
  const n = formatWishlistNotificationCount(notificationCount);
  return `${n} wishlist ${notificationCount === 1 ? 'update' : 'updates'}`;
}

export const WISHLIST_NOTIFICATIONS_REFRESH_EVENT = 'wishlistNotificationsRefresh';
/** Fallback poll when socket is connected (real-time updates use `listing:updated`). */
export const WISHLIST_POLL_INTERVAL_MS = 120000;

export function isOnWishlistPage() {
  return typeof window !== 'undefined' && window.location.pathname === '/wishlist';
}

/** Request a wishlist notification refresh (e.g. after a listing price/status change). */
export function notifyWishlistNotificationsRefresh() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WISHLIST_NOTIFICATIONS_REFRESH_EVENT));
}
