import React from 'react';
import { useNavigate } from 'react-router';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { ChevronLeft, ChevronRight, Heart, TrendingDown, Camera } from 'lucide-react';
import { cn } from './ui/utils';
import { useAuth } from '../contexts/authContext';
import { useWishlist } from '../contexts/wishlistContext';
import { toast } from 'sonner';
import { formatUsdPrice } from '../utils/formatPrice';

const PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='600'%3E%3Crect width='800' height='600' fill='%23f3f4f6'/%3E%3Ctext x='400' y='300' text-anchor='middle' dominant-baseline='middle' fill='%239ca3af' font-size='28' font-family='sans-serif'%3ENo Image%3C/text%3E%3C/svg%3E";

const SCROLL_POSITION_KEY = 'sfsu-marketplace-scroll';
const WISHLIST_SCROLL_POSITION_KEY = 'sfsu-marketplace-wishlist-scroll';
const CONVERSATION_THREAD_SCROLL_KEY = 'conversationThreadScrollPosition';
const getConditionBadgeClassName = (condition) => {
  switch ((condition || '').toLowerCase()) {
    case 'new':
      return 'border-orange-300 bg-orange-50 text-orange-700';
    case 'like new':
      return 'border-[#B1A5D0] bg-[#f4f1fa] text-[#442C8B]';
    case 'good':
      return 'border-blue-300 bg-blue-50 text-blue-700';
    case 'fair':
      return 'border-green-300 bg-green-50 text-green-700';
    default:
      return 'border-gray-300 bg-gray-50 text-gray-700';
  }
};

export const ItemCard = ({
  item,
  hideWishlistButton = false,
  dimmed = false,
  wishlistPriceDrop = null,
  highlightUnavailable = false,
}) => {
  const navigate = useNavigate();
  const { user, hasCapability } = useAuth();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const [selectedImageIndex, setSelectedImageIndex] = React.useState(0);
  const touchStartXRef = React.useRef(null);
  const touchStartYRef = React.useRef(null);
  const skipCardClickRef = React.useRef(false);

  // Check if this is the user's own item
  const isOwnItem = user?.id === item.sellerId;
  const canUseWishlist = hasCapability('canUseWishlist');
  const onWishlistPage = window.location.pathname === '/wishlist';

  const handleClick = () => {
    // Check if we're on the wishlist page
    if (window.location.pathname === '/wishlist') {
      // Save wishlist scroll position
      sessionStorage.setItem(WISHLIST_SCROLL_POSITION_KEY, window.scrollY.toString());
      sessionStorage.setItem('fromWishlist', 'true');
      // Drop stale return flags so detail page shows "Back to Wishlist", not dashboard/admin flows
      sessionStorage.removeItem('dashboardReturnToListings');
      sessionStorage.removeItem('dashboardSortField');
      sessionStorage.removeItem('dashboardSortOrder');
      sessionStorage.removeItem('dashboardScrollPosition');
      sessionStorage.removeItem('dashboardRestoreBuyerSeller');
      sessionStorage.removeItem('fromAdmin');
    } else {
      // Save browse scroll position
      sessionStorage.setItem(SCROLL_POSITION_KEY, window.scrollY.toString());
      sessionStorage.removeItem('fromWishlist');
    }

    // Clear Dashboard navigation flags when navigating from Browse/Homepage
    // This ensures item pages from Browse show "Back to Browse" instead of "Back to My Listings"
    if (window.location.pathname !== '/wishlist') {
      sessionStorage.removeItem('dashboardReturnToListings');
      sessionStorage.removeItem('dashboardSortField');
      sessionStorage.removeItem('dashboardSortOrder');
      sessionStorage.removeItem('dashboardScrollPosition');
      sessionStorage.removeItem('dashboardRestoreBuyerSeller');
    }

    // Clear conversation navigation flags
    sessionStorage.removeItem('conversationItemId');
    sessionStorage.removeItem('conversationOtherUserId');
    sessionStorage.removeItem('conversationOtherUserName');
    sessionStorage.removeItem(CONVERSATION_THREAD_SCROLL_KEY);
  };

  const handleWishlistToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      toast.error('Please sign in to save items to your wishlist');
      return;
    }
    if (!canUseWishlist) {
      toast.error('Your account cannot use wishlist features');
      return;
    }

    if (isOwnItem) {
      toast.error('You cannot wishlist your own listing');
      return;
    }

    const inWishlist = isInWishlist(item.id);
    try {
      await toggleWishlist(item.id, { price: item.price, status: item.status });
      toast.success(inWishlist ? 'Removed from wishlist' : 'Added to wishlist');
    } catch {
      toast.error('Failed to update wishlist');
    }
  };

  const listingImages = item.images?.filter(Boolean) || [];
  const hasImages = listingImages.length > 0;
  const canBrowseImages = listingImages.length > 1;
  const currentImage = listingImages[selectedImageIndex] || item.images?.[0] || PLACEHOLDER;

  React.useEffect(() => {
    setSelectedImageIndex(0);
  }, [item.id]);

  const showPreviousImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canBrowseImages) return;
    setSelectedImageIndex((prev) => (prev - 1 + listingImages.length) % listingImages.length);
  };

  const showNextImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canBrowseImages) return;
    setSelectedImageIndex((prev) => (prev + 1) % listingImages.length);
  };

  const handleCardNavigation = () => {
    if (skipCardClickRef.current) {
      skipCardClickRef.current = false;
      return;
    }
    handleClick();
    navigate(`/item/${item.id}`);
  };

  const handleCardKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardNavigation();
    }
  };

  const handleImageTouchStart = (e) => {
    if (!canBrowseImages) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleImageTouchEnd = (e) => {
    if (!canBrowseImages || touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0]?.clientX ?? null;
    const touchEndY = e.changedTouches[0]?.clientY ?? null;
    if (touchEndX === null) return;

    const deltaX = touchEndX - touchStartXRef.current;
    const deltaY = touchEndY !== null && touchStartYRef.current !== null
      ? touchEndY - touchStartYRef.current
      : 0;
    const SWIPE_THRESHOLD_PX = 35;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
      skipCardClickRef.current = true;
      if (deltaX > 0) {
        setSelectedImageIndex((prev) => (prev - 1 + listingImages.length) % listingImages.length);
      } else {
        setSelectedImageIndex((prev) => (prev + 1) % listingImages.length);
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const showPriceDropBadge = onWishlistPage && wishlistPriceDrop;

  return (
    <Card
      className={cn(
        'relative flex h-full min-h-0 min-w-0 flex-col gap-0 overflow-hidden transition-all hover:shadow-lg hover:border-[#442C8B] cursor-pointer',
        highlightUnavailable && 'ring-2 ring-amber-400/90 ring-offset-2',
      )}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={handleCardNavigation}
        onKeyDown={handleCardKeyDown}
        className={`flex h-full min-h-0 min-w-0 flex-1 flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2${dimmed ? ' opacity-60' : ''}`}
      >
        {highlightUnavailable && (
          <span className="absolute top-1.5 left-1.5 z-10 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-md sm:top-2 sm:left-2 sm:text-xs sm:px-2.5 sm:py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-white/90" aria-hidden />
            New
          </span>
        )}
        {isOwnItem && (
          <div className="absolute top-1.5 right-1.5 bg-indigo-600 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full shadow-lg z-10 sm:text-xs sm:px-2 sm:py-1 sm:top-2 sm:right-2 max-w-[calc(100%-3rem)] truncate">
            Your Listing
          </div>
        )}
        <div className="relative h-[200px] overflow-hidden bg-gray-100">
          {hasImages ? (
            <img
              src={currentImage}
              alt={item.title}
              width={1200}
              height={1200}
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
              onError={(e) => { e.target.onerror = null; e.target.src = PLACEHOLDER; }}
              onTouchStart={handleImageTouchStart}
              onTouchEnd={handleImageTouchEnd}
              style={{ touchAction: 'pan-y' }}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#005755]">
              <Camera className="h-8 w-8 text-white/60" aria-hidden="true" />
              <span className="text-xs font-medium text-white/50 tracking-wide uppercase">No Photo</span>
            </div>
          )}
          {canBrowseImages && (
            <>
              <button
                type="button"
                onClick={showPreviousImage}
                className="absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1 shadow hover:bg-white sm:left-2 sm:p-1.5"
                aria-label="Previous listing image"
              >
                <ChevronLeft className="h-3.5 w-3.5 text-gray-700 sm:h-4 sm:w-4" />
              </button>
              <button
                type="button"
                onClick={showNextImage}
                className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1 shadow hover:bg-white sm:right-2 sm:p-1.5"
                aria-label="Next listing image"
              >
                <ChevronRight className="h-3.5 w-3.5 text-gray-700 sm:h-4 sm:w-4" />
              </button>
              <div className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                {selectedImageIndex + 1}/{listingImages.length}
              </div>
            </>
          )}
          {showPriceDropBadge && (
            <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 rounded-full border border-green-300 bg-green-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-md sm:text-xs">
              <TrendingDown className="h-3 w-3" aria-hidden />
              Price drop
            </span>
          )}
        </div>
        <CardContent className="flex min-h-0 min-w-0 flex-1 flex-col justify-between p-2.5 sm:p-3">
          <div className="min-w-0">
            <div className="mb-1.5 min-w-0 sm:mb-2">
              <h3
                className="text-sm font-semibold leading-snug text-gray-900 line-clamp-2 break-words sm:text-base"
                style={{ minHeight: '2.8em' }}
              >
                {item.title}
              </h3>
            </div>

          {/* Price */}
          <div className="mb-1.5 sm:mb-2">
            {wishlistPriceDrop ? (
              <div className="flex flex-wrap items-baseline gap-1 sm:gap-2">
                <p className="text-xs text-gray-500 line-through tabular-nums sm:text-sm">
                  {formatUsdPrice(wishlistPriceDrop.oldPrice)}
                </p>
                <p className="text-lg font-bold tabular-nums text-green-600 sm:text-xl">
                  {formatUsdPrice(item.price)}
                </p>
              </div>
            ) : item.originalPrice && item.price < item.originalPrice ? (
              <div className="flex flex-wrap items-baseline gap-1 sm:gap-2">
                <p className="text-lg font-bold tabular-nums text-green-600 sm:text-xl">
                  {formatUsdPrice(item.price)}
                </p>
                <p className="text-xs text-gray-500 line-through sm:text-sm">
                  {formatUsdPrice(item.originalPrice)}
                </p>
              </div>
            ) : (
              <p className="text-lg font-bold tabular-nums text-[#442C8B] sm:text-xl">
                {formatUsdPrice(item.price)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 mb-1.5 min-w-0 sm:gap-2 sm:mb-2">
            <Badge variant="secondary" className="max-w-full min-w-0 shrink truncate">
              {item.category}
            </Badge>
            <Badge variant="outline" className={getConditionBadgeClassName(item.condition)}>
              {item.condition || 'Used'}
            </Badge>
            {item.courseCode && (
              <Badge variant="default" className="max-w-full min-w-0 truncate bg-blue-600">
                {item.courseCode}
              </Badge>
            )}
          </div>
          </div>

          <div className="flex min-w-0 flex-col gap-0.5 border-t border-gray-100 pt-1.5 text-xs text-gray-500 sm:pt-2 sm:text-sm">
            <span className="min-w-0 truncate">
              By {item.sellerName || item.sellerEmail || 'SFSU Student'}
            </span>
            {item.createdAt ? (
              <span className="min-w-0 text-gray-400">
                Posted {new Date(item.createdAt).toLocaleDateString()}
              </span>
            ) : null}
          </div>
        </CardContent>
      </div>

      {user && canUseWishlist && !isOwnItem && !hideWishlistButton && (
        <button
          onClick={handleWishlistToggle}
          className={`absolute top-1.5 right-1.5 rounded-full shadow-md hover:shadow-lg transition-all z-20 flex items-center gap-1 sm:top-2 sm:right-2 sm:gap-1.5 ${
            isInWishlist(item.id) && onWishlistPage
              ? 'bg-red-600 text-white px-3 py-2'
              : 'bg-white p-2'
          }`}
          aria-label={isInWishlist(item.id) ? 'Remove from wishlist' : 'Add to wishlist'}
          title={isInWishlist(item.id) ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart
            aria-hidden="true"
            className={`h-4 w-4 transition-colors sm:h-5 sm:w-5 ${
              isInWishlist(item.id)
                ? (onWishlistPage ? 'fill-white text-white' : 'fill-red-500 text-red-500')
                : 'text-gray-400 hover:text-red-500'
            }`}
          />
          {isInWishlist(item.id) && onWishlistPage && (
            <span className="text-xs font-semibold tracking-wide">
              Remove
            </span>
          )}
        </button>
      )}
    </Card>
  );
};
