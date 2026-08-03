import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { hasPendingScrollRestore } from '../utils/navigationSession';

export function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const fromItemPage = Boolean(location.state?.fromItemPage);
  const fromWishlistReturn = Boolean(location.state?.fromWishlistReturn);
  const returnToDashboardListings = Boolean(location.state?.returnToListings);

  useEffect(() => {
    // Keep browser-like restoration on back/forward navigation.
    if (navigationType === 'POP') return;
    // Home restores filters, pagination, and scroll from sessionStorage when returning from an item.
    if (location.pathname === '/' && fromItemPage) return;
    // Wishlist restores scroll from sessionStorage (set when opening an item from the wishlist).
    if (location.pathname === '/wishlist' && fromWishlistReturn) return;
    // Dashboard / admin / browse: skip scroll-to-top when an in-app return is pending.
    if (
      returnToDashboardListings ||
      hasPendingScrollRestore(location.pathname)
    ) {
      return;
    }
    window.scrollTo(0, 0);
  }, [
    location.pathname,
    returnToDashboardListings,
    fromItemPage,
    fromWishlistReturn,
    navigationType,
  ]);

  return null;
}