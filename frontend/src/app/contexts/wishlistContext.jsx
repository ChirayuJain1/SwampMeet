import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router';
import { useAuth } from './authContext';
import { fetchWishlist, fetchWishlistListings, addWishlistItem, removeWishlistItem } from '../services/api';
import { subscribeLiveRefresh } from '../utils/liveRefresh';
import { subscribeListingUpdates } from '../utils/listingLiveUpdates';
import {
  buildWishlistNotice,
  isOnWishlistPage,
  WISHLIST_NOTIFICATIONS_REFRESH_EVENT,
  WISHLIST_POLL_INTERVAL_MS,
} from '../utils/wishlistNotifications';

const STATUSES_KEY = 'sfsu-wishlist-known-statuses';
const OG_PRICES_KEY = 'sfsu-wishlist-og-prices';
const LAST_SEEN_PRICES_KEY = 'sfsu-wishlist-last-seen-prices';
const NOTIFICATION_COUNT_KEY = 'sfsu-wishlist-notification-count';
const PRICE_DROPS_KEY = 'sfsu-wishlist-price-drop-count';
const UNAVAILABLE_KEY = 'sfsu-wishlist-unavailable-count';

const WishlistContext = createContext(undefined);

const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
};

const isAvailable = (status) => status === 'approved';

export const WishlistProvider = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);
  const [wishlistItemIds, setWishlistItemIds] = useState([]);
  const [wishlistNotificationCount, setWishlistNotificationCount] = useState(() =>
    parseInt(localStorage.getItem(NOTIFICATION_COUNT_KEY) || '0', 10)
  );
  const [priceDropCount, setPriceDropCount] = useState(() =>
    parseInt(localStorage.getItem(PRICE_DROPS_KEY) || '0', 10)
  );
  const [unavailableCount, setUnavailableCount] = useState(() =>
    parseInt(localStorage.getItem(UNAVAILABLE_KEY) || '0', 10)
  );
  const refreshGenerationRef = useRef(0);

  const persistCounts = useCallback((drops, unavailable) => {
    const total = drops + unavailable;
    localStorage.setItem(PRICE_DROPS_KEY, String(drops));
    localStorage.setItem(UNAVAILABLE_KEY, String(unavailable));
    localStorage.setItem(NOTIFICATION_COUNT_KEY, String(total));
    setPriceDropCount(drops);
    setUnavailableCount(unavailable);
    setWishlistNotificationCount(total);
  }, []);

  const hasPriceDrop = (item, ogPrices, lastSeenPrices) => {
    if (!isAvailable(item.status)) return false;
    const og = parseFloat(ogPrices[item.id]);
    const current = parseFloat(item.price);
    const lastSeen = parseFloat(lastSeenPrices[item.id]);
    if (isNaN(og) || isNaN(current) || current >= og) return false;
    if (isNaN(lastSeen)) return true;
    return current < lastSeen;
  };

  const analyzeItems = useCallback((fetchedItems, { recordBaseline = false } = {}) => {
    const statuses = readJson(STATUSES_KEY, {});
    const ogPrices = readJson(OG_PRICES_KEY, {});
    const lastSeenPrices = readJson(LAST_SEEN_PRICES_KEY, {});
    let drops = 0;
    let unavailable = 0;

    fetchedItems.forEach((item) => {
      const knownStatus = statuses[item.id];
      const currentStatus = item.status;

      if (knownStatus == null) {
        statuses[item.id] = currentStatus;
        if (item.price != null) {
          if (ogPrices[item.id] == null) ogPrices[item.id] = String(item.price);
          if (lastSeenPrices[item.id] == null) lastSeenPrices[item.id] = String(item.price);
        }
        return;
      }

      if (recordBaseline) {
        statuses[item.id] = currentStatus;
        if (item.price != null) lastSeenPrices[item.id] = String(item.price);
        return;
      }

      if (isAvailable(knownStatus) && !isAvailable(currentStatus)) {
        unavailable++;
      }

      if (hasPriceDrop(item, ogPrices, lastSeenPrices)) {
        drops++;
      }
    });

    localStorage.setItem(STATUSES_KEY, JSON.stringify(statuses));
    localStorage.setItem(OG_PRICES_KEY, JSON.stringify(ogPrices));
    localStorage.setItem(LAST_SEEN_PRICES_KEY, JSON.stringify(lastSeenPrices));
    return { drops, unavailable };
  }, []);

  // Load wishlist from DB when user logs in
  useEffect(() => {
    if (user) {
      fetchWishlist(user.id)
        .then(ids => setWishlistItemIds(ids))
        .catch(() => setWishlistItemIds([]));
    } else {
      setWishlistItemIds([]);
      persistCounts(0, 0);
    }
  }, [user, persistCounts]);

  const addToWishlist = async (itemId, { price, status = 'approved' } = {}) => {
    if (!user) return;
    await addWishlistItem({ userId: user.id, listingId: itemId });
    setWishlistItemIds(prev => [...prev, itemId]);

    const statuses = readJson(STATUSES_KEY, {});
    const ogPrices = readJson(OG_PRICES_KEY, {});
    const lastSeenPrices = readJson(LAST_SEEN_PRICES_KEY, {});
    statuses[itemId] = status;
    if (price != null) {
      const priceStr = String(price);
      ogPrices[itemId] = priceStr;
      lastSeenPrices[itemId] = priceStr;
    }
    localStorage.setItem(STATUSES_KEY, JSON.stringify(statuses));
    localStorage.setItem(OG_PRICES_KEY, JSON.stringify(ogPrices));
    localStorage.setItem(LAST_SEEN_PRICES_KEY, JSON.stringify(lastSeenPrices));
  };

  const removeFromWishlist = async (itemId) => {
    if (!user) return;
    await removeWishlistItem({ userId: user.id, listingId: itemId });
    setWishlistItemIds(prev => prev.filter(id => id !== itemId));

    const statuses = readJson(STATUSES_KEY, {});
    const ogPrices = readJson(OG_PRICES_KEY, {});
    const lastSeenPrices = readJson(LAST_SEEN_PRICES_KEY, {});
    delete statuses[itemId];
    delete ogPrices[itemId];
    delete lastSeenPrices[itemId];
    localStorage.setItem(STATUSES_KEY, JSON.stringify(statuses));
    localStorage.setItem(OG_PRICES_KEY, JSON.stringify(ogPrices));
    localStorage.setItem(LAST_SEEN_PRICES_KEY, JSON.stringify(lastSeenPrices));
  };

  const isInWishlist = (itemId) => !!user && wishlistItemIds.includes(itemId);

  const toggleWishlist = async (itemId, meta = {}) => {
    if (isInWishlist(itemId)) {
      await removeFromWishlist(itemId);
    } else {
      await addToWishlist(itemId, meta);
    }
  };

  const checkAndSetWishlistChanges = useCallback((fetchedItems) => {
    const { drops, unavailable } = analyzeItems(fetchedItems);
    persistCounts(drops, unavailable);
  }, [analyzeItems, persistCounts]);

  const clearWishlistChanges = useCallback((fetchedItems) => {
    analyzeItems(fetchedItems, { recordBaseline: true });
    persistCounts(0, 0);
  }, [analyzeItems, persistCounts]);

  const getPriceDrops = useCallback((fetchedItems) => {
    const ogPrices = readJson(OG_PRICES_KEY, {});
    const lastSeenPrices = readJson(LAST_SEEN_PRICES_KEY, {});
    return fetchedItems
      .filter(item => hasPriceDrop(item, ogPrices, lastSeenPrices))
      .map(item => ({
        id: item.id,
        oldPrice: parseFloat(ogPrices[item.id]),
        newPrice: parseFloat(item.price),
      }));
  }, []);

  const getWishlistPriceDisplay = useCallback((fetchedItems) => {
    const ogPrices = readJson(OG_PRICES_KEY, {});
    const result = {};
    fetchedItems.forEach((item) => {
      if (!isAvailable(item.status)) return;
      const og = parseFloat(ogPrices[item.id]);
      const current = parseFloat(item.price);
      if (!isNaN(og) && !isNaN(current) && current < og) {
        result[item.id] = { oldPrice: og, newPrice: current };
      }
    });
    return result;
  }, []);

  const getNewlyUnavailable = useCallback((fetchedItems) => {
    const statuses = readJson(STATUSES_KEY, {});
    return fetchedItems.filter(
      item => isAvailable(statuses[item.id]) && !isAvailable(item.status)
    );
  }, []);

  const prepareWishlistVisit = useCallback((fetchedItems, { pendingPriceDrops = 0, pendingUnavailable = 0 } = {}) => {
    const drops = getPriceDrops(fetchedItems);
    const newlyUnavailable = getNewlyUnavailable(fetchedItems);
    const priceDrops = Math.max(pendingPriceDrops, drops.length);
    const unavailable = Math.max(pendingUnavailable, newlyUnavailable.length);

    return {
      priceDisplay: getWishlistPriceDisplay(fetchedItems),
      newlyUnavailable,
      notice: buildWishlistNotice({ priceDrops, unavailable }),
    };
  }, [getPriceDrops, getWishlistPriceDisplay, getNewlyUnavailable]);

  const loadWishlistListings = useCallback(async () => {
    if (!user || wishlistItemIds.length === 0) return [];
    return fetchWishlistListings(user.id);
  }, [user, wishlistItemIds]);

  const refreshWishlistNotifications = useCallback(async () => {
    if (!user || wishlistItemIds.length === 0) {
      persistCounts(0, 0);
      return [];
    }
    if (isOnWishlistPage()) return [];

    const generation = ++refreshGenerationRef.current;
    try {
      const items = await fetchWishlistListings(user.id);
      if (generation !== refreshGenerationRef.current) return items;
      checkAndSetWishlistChanges(items);
      return items;
    } catch {
      return [];
    }
  }, [user, wishlistItemIds, checkAndSetWishlistChanges, persistCounts]);

  // Resume badge checks after leaving the wishlist page (polling is paused there).
  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = location.pathname;
    if (prev === '/wishlist' && location.pathname !== '/wishlist') {
      refreshWishlistNotifications();
    }
  }, [location.pathname, refreshWishlistNotifications]);

  // Live nav badge: listing events + debounced refresh + shared fallback poll
  useEffect(() => {
    if (!user || wishlistItemIds.length === 0) return;

    const scheduleIfAwayFromWishlist = () => {
      if (!isOnWishlistPage()) refreshWishlistNotifications();
    };

    const onRefreshEvent = () => scheduleIfAwayFromWishlist();

    window.addEventListener(WISHLIST_NOTIFICATIONS_REFRESH_EVENT, onRefreshEvent);
    const unregisterListing = subscribeListingUpdates(scheduleIfAwayFromWishlist, {
      debounceMs: 300,
    });
    const unregisterLive = subscribeLiveRefresh(
      'wishlist-badge',
      refreshWishlistNotifications,
      { intervalMs: WISHLIST_POLL_INTERVAL_MS }
    );

    return () => {
      window.removeEventListener(WISHLIST_NOTIFICATIONS_REFRESH_EVENT, onRefreshEvent);
      unregisterListing();
      unregisterLive();
    };
  }, [user, wishlistItemIds, refreshWishlistNotifications]);

  return (
    <WishlistContext.Provider value={{
      wishlistItemIds,
      wishlistChanges: wishlistNotificationCount,
      wishlistNotificationCount,
      priceDropCount,
      unavailableCount,
      addToWishlist,
      removeFromWishlist,
      isInWishlist,
      toggleWishlist,
      loadWishlistListings,
      refreshWishlistNotifications,
      clearWishlistChanges,
      prepareWishlistVisit,
      getWishlistPriceDisplay,
    }}>
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within a WishlistProvider');
  return context;
};
