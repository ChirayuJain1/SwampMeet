import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useAuth } from '../contexts/authContext';
import { useWishlist } from '../contexts/wishlistContext';
import { Heart, ShoppingBag, TrendingDown, CheckCircle, XCircle, Clock, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ItemCard } from '../components/itemCard';
import { WishlistNoticeBanner } from '../components/wishlistNoticeBanner';
import { createLiveRefresh } from '../utils/liveRefresh';
import {
  applyWishlistListingPatch,
  subscribeListingUpdates,
} from '../utils/listingLiveUpdates';
import { WISHLIST_POLL_INTERVAL_MS } from '../utils/wishlistNotifications';

const WISHLIST_SCROLL_POSITION_KEY = 'sfsu-marketplace-wishlist-scroll';

const sortByRecentlyUpdated = (items) =>
  [...items].sort((a, b) => {
    const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return bTime - aTime;
  });

export default function Wishlist() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    wishlistItemIds,
    loadWishlistListings,
    clearWishlistChanges,
    prepareWishlistVisit,
    removeFromWishlist,
    addToWishlist,
    priceDropCount,
    unavailableCount,
  } = useWishlist();
  const [fetchedItems, setFetchedItems] = useState([]);
  const [wishlistPriceDisplay, setWishlistPriceDisplay] = useState({});
  const [newlyUnavailable, setNewlyUnavailable] = useState([]);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(wishlistItemIds?.length));
  const hasRestoredWishlistScrollRef = useRef(false);

  const loadWishlistItems = React.useCallback(() => {
    if (!wishlistItemIds.length) {
      setFetchedItems([]);
      setWishlistPriceDisplay({});
      setNewlyUnavailable([]);
      setNotice(null);
      setLoading(false);
      return;
    }
    const pendingPriceDrops = priceDropCount;
    const pendingUnavailable = unavailableCount;
    setLoading(true);
    loadWishlistListings()
      .then((valid) => {
        const visit = prepareWishlistVisit(valid, { pendingPriceDrops, pendingUnavailable });

        setFetchedItems(valid);
        setWishlistPriceDisplay(visit.priceDisplay);
        setNewlyUnavailable(visit.newlyUnavailable);
        setNotice(visit.notice);
        clearWishlistChanges(valid);
      })
      .finally(() => setLoading(false));
  }, [
    wishlistItemIds,
    loadWishlistListings,
    clearWishlistChanges,
    prepareWishlistVisit,
    priceDropCount,
    unavailableCount,
  ]);

  const applyWishlistPatch = React.useCallback(
    (patch) => {
      const id = String(patch.id);
      const isWishlisted = wishlistItemIds.some((itemId) => String(itemId) === id);
      if (!isWishlisted) return;

      setFetchedItems((previousItems) => {
        const nextItems = sortByRecentlyUpdated(
          applyWishlistListingPatch(previousItems, patch)
        );
        const visit = prepareWishlistVisit(nextItems, {
          pendingPriceDrops: priceDropCount,
          pendingUnavailable: unavailableCount,
        });
        setWishlistPriceDisplay(visit.priceDisplay);
        setNewlyUnavailable(visit.newlyUnavailable);
        setNotice(visit.notice);
        return nextItems;
      });
    },
    [
      wishlistItemIds,
      prepareWishlistVisit,
      priceDropCount,
      unavailableCount,
    ]
  );

  useEffect(() => {
    loadWishlistItems();
  }, [loadWishlistItems]);

  useEffect(() => {
    if (!user || !wishlistItemIds.length) return;

    const live = createLiveRefresh({
      refresh: loadWishlistItems,
      intervalMs: WISHLIST_POLL_INTERVAL_MS,
    });
    const unregisterListing = subscribeListingUpdates(applyWishlistPatch);
    const unbindLive = live.bind();

    return () => {
      unregisterListing();
      unbindLive();
    };
  }, [user, wishlistItemIds.length, loadWishlistItems, applyWishlistPatch]);

  useEffect(() => {
    const handleNavReset = () => {
      hasRestoredWishlistScrollRef.current = true;
      sessionStorage.removeItem(WISHLIST_SCROLL_POSITION_KEY);
      window.scrollTo(0, 0);
      loadWishlistItems();
    };
    window.addEventListener('wishlistNavReset', handleNavReset);
    return () => window.removeEventListener('wishlistNavReset', handleNavReset);
  }, [loadWishlistItems]);

  useLayoutEffect(() => {
    if (loading || hasRestoredWishlistScrollRef.current) return;

    const raw = sessionStorage.getItem(WISHLIST_SCROLL_POSITION_KEY);
    if (!raw) {
      hasRestoredWishlistScrollRef.current = true;
      return;
    }

    const y = parseInt(raw, 10);
    const scrollY = Number.isNaN(y) ? 0 : y;
    const apply = () => window.scrollTo(0, scrollY);
    apply();
    let innerRaf;
    const outerRaf = requestAnimationFrame(() => {
      apply();
      innerRaf = requestAnimationFrame(() => {
        apply();
        sessionStorage.removeItem(WISHLIST_SCROLL_POSITION_KEY);
        hasRestoredWishlistScrollRef.current = true;
      });
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf != null) cancelAnimationFrame(innerRaf);
    };
  }, [loading]);

  const handleRemoveItem = async (item) => {
    setFetchedItems(prev => prev.filter(i => i.id !== item.id));
    try {
      await removeFromWishlist(item.id);
    } catch {
      setFetchedItems(prev => [...prev, item]);
      toast.error('Failed to remove item');
      return;
    }
    toast('Removed from wishlist', {
      description: item.title,
      duration: 5000,
      action: {
        label: 'Undo',
        onClick: async () => {
          try {
            await addToWishlist(item.id, { price: item.price, status: item.status });
            loadWishlistItems();
          } catch {
            toast.error('Failed to restore item');
          }
        },
      },
    });
  };

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-md mx-auto text-center">
          <Heart className="size-16 mx-auto mb-4 text-gray-300" />
          <h1 className="text-3xl mb-4">Your Wishlist</h1>
          <p className="text-gray-600 mb-6">Sign in to save items and get alerts when prices drop or items sell.</p>
          <Link to="/login" className="inline-block bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition-colors">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const available = sortByRecentlyUpdated(fetchedItems.filter(i => i.status === 'approved'));
  const pendingItems = sortByRecentlyUpdated(fetchedItems.filter(i => i.status === 'pending'));
  const unavailable = sortByRecentlyUpdated(fetchedItems.filter(i => i.status !== 'approved' && i.status !== 'pending'));
  const priceDropItems = available.filter(item => wishlistPriceDisplay[item.id]);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <Heart className="size-8 text-purple-600" />
          <h1 className="text-3xl font-bold text-gray-900">My Wishlist</h1>
        </div>
        <p className="text-gray-500 text-sm">{wishlistItemIds.length} saved item{wishlistItemIds.length !== 1 ? 's' : ''}</p>
      </div>

      {!loading && <WishlistNoticeBanner notice={notice} />}

      {loading ? (
        <div className="text-center py-16 text-gray-500">Loading your wishlist...</div>
      ) : wishlistItemIds.length === 0 ? (
        <div className="text-center py-16">
          <ShoppingBag className="size-16 mx-auto mb-4 text-gray-300" />
          <h2 className="text-2xl font-semibold mb-2">Your wishlist is empty</h2>
          <p className="text-gray-600 mb-6">Tap the heart on any listing to save it here.</p>
          <Link to="/" className="inline-block bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition-colors">
            Browse Items
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {priceDropItems.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-3">
                <TrendingDown className="h-5 w-5 text-green-600" />
                Price Drops
                <span className="text-gray-400 font-normal text-sm">({priceDropItems.length})</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {priceDropItems.map(item => (
                  <div key={item.id} className="relative group">
                    <ItemCard item={item} hideWishlistButton wishlistPriceDrop={wishlistPriceDisplay[item.id]} />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleRemoveItem(item); }}
                      className="absolute top-1.5 right-1.5 z-30 sm:top-2 sm:right-2 rounded-full bg-white/90 p-1.5 text-gray-500 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all shadow-md"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {available.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-3">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Available
                <span className="text-gray-400 font-normal text-sm">({available.length})</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {available.map(item => (
                  <div key={item.id} className="relative group">
                    <ItemCard item={item} hideWishlistButton />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleRemoveItem(item); }}
                      className="absolute top-1.5 right-1.5 z-30 sm:top-2 sm:right-2 rounded-full bg-white/90 p-1.5 text-gray-500 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all shadow-md"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {pendingItems.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-3">
                <Clock className="h-5 w-5 text-amber-500" />
                Awaiting Reapproval
                <span className="text-gray-400 font-normal text-sm">({pendingItems.length})</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {pendingItems.map(item => (
                  <div key={item.id} className="relative group">
                    <ItemCard item={item} hideWishlistButton dimmed />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleRemoveItem(item); }}
                      className="absolute top-1.5 right-1.5 z-30 sm:top-2 sm:right-2 rounded-full bg-white/90 p-1.5 text-gray-500 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all shadow-md"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {unavailable.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-3">
                <XCircle className="h-5 w-5 text-gray-400" />
                No Longer Available
                <span className="text-gray-400 font-normal text-sm">({unavailable.length})</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {unavailable.map(item => (
                  <div key={item.id} className="relative group">
                    <ItemCard item={item} hideWishlistButton dimmed />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleRemoveItem(item); }}
                      className="absolute top-1.5 right-1.5 z-30 sm:top-2 sm:right-2 rounded-full bg-white/90 p-1.5 text-gray-500 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all shadow-md"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
