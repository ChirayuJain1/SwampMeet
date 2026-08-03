import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { useWishlist } from '../contexts/wishlistContext';
import { fetchListingById, sendMessage, updateListingStatus, deleteListing } from '../services/api';
import { patchListingRecord, subscribeListingUpdates } from '../utils/listingLiveUpdates';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Card, CardContent } from '../components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Checkbox } from '../components/ui/checkbox';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alertDialog';
import { navigateBackWithFallback } from '../utils/navigation';
import {
  buildOpenConversationNavigateState,
  isConversationReturnActive,
  navigateBackToDashboardConversation,
  prepareOpenConversationFromItem,
} from '../utils/dashboardConversationReturn';
import { formatUsdPrice } from '../utils/formatPrice';
import { ArrowLeft, Calendar, User, MessageCircle, CheckCircle, Heart, Edit, XCircle, ShieldCheck, Clock, Package, ChevronLeft, ChevronRight, Trash2, RotateCcw, ArchiveRestore } from 'lucide-react';
import { toast } from 'sonner';
import { isValidListingId } from '../utils/listingFormValidation';

// Available rejection reasons (same as Admin page)
const REJECTION_REASONS = [
  'Inappropriate content',
  'Prohibited item',
  'Duplicate listing',
  'Incomplete information',
  'Suspicious activity',
  'Violates terms of service'
];
const getConditionBadgeClassName = (condition) => {
  switch ((condition || '').toLowerCase()) {
    case 'new':
      return 'border-orange-300 bg-orange-50 text-orange-700';
    case 'like new':
      return 'border-purple-300 bg-purple-50 text-purple-700';
    case 'good':
      return 'border-blue-300 bg-blue-50 text-blue-700';
    case 'fair':
      return 'border-green-300 bg-green-50 text-green-700';
    default:
      return 'border-gray-300 bg-gray-50 text-gray-700';
  }
};

export default function ItemDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, hasCapability, setDashboardRole } = useAuth();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const [message, setMessage] = useState('Hi, I am interested in this item.');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [isApproveDialogOpen, setIsApproveDialogOpen] = useState(false);
  const [isMarkSoldDialogOpen, setIsMarkSoldDialogOpen] = useState(false);
  const [isMarkAvailableDialogOpen, setIsMarkAvailableDialogOpen] = useState(false);
  const [deleteListingDialogOpen, setDeleteListingDialogOpen] = useState(false);
  const [isReturnToReviewDialogOpen, setIsReturnToReviewDialogOpen] = useState(false);
  const [rejectionReasons, setRejectionReasons] = useState([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const touchStartXRef = React.useRef(null);
  const touchStartYRef = React.useRef(null);
  const handledMissingItemRef = React.useRef(false);
  const messageTextareaRef = React.useRef(null);

  const focusMessageAtEnd = () => {
    const textarea = messageTextareaRef.current;
    if (!textarea) return;
    textarea.focus();
    const length = textarea.value.length;
    textarea.setSelectionRange(length, length);
  };

  // Check if user came from dashboard - try multiple ways to access state
  const locationState = location.state;
  
  // Check BOTH location.state AND sessionStorage
  const fromAdminState = locationState?.fromAdmin === true;
  const fromMyListingsState = locationState?.fromMyListings === true;
  const fromConversationState = locationState?.fromConversation === true;
  const returnToConversationSession = isConversationReturnActive();
  const hasSessionStorageFlag = sessionStorage.getItem('dashboardReturnToListings') === 'true';
  const fromWishlistFlag = sessionStorage.getItem('fromWishlist') === 'true';
  const fromDashboardWishlistFlag = sessionStorage.getItem('fromDashboardWishlist') === 'true';
  const fromAdminFlag = sessionStorage.getItem('fromAdmin') === 'true';
  const adminTabName = sessionStorage.getItem('sfsu-marketplace-admin-tab-name') || 'Admin Dashboard';

  // Check if we returned from login (user was guest, logged in, came back)
  const returnPath = sessionStorage.getItem('itemDetailReturnPath');
  const shouldReturnToBrowse = returnPath === 'browse';

  // Priority: Conversation > My Listings > Admin > Dashboard Wishlist > Wishlist Page > Dashboard > Browse (from login) > Browse
  // Only one can be true at a time based on priority
  const fromConversation = fromConversationState || returnToConversationSession;
  const fromMyListings = !fromConversation && (hasSessionStorageFlag || fromMyListingsState);
  const fromAdmin = !fromConversation && !fromMyListings && (fromAdminState || fromAdminFlag);
  const fromDashboardWishlist = !fromConversation && !fromMyListings && !fromAdmin && fromDashboardWishlistFlag;
  const fromWishlist = !fromConversation && !fromMyListings && !fromAdmin && !fromDashboardWishlist && fromWishlistFlag;
  const fromDashboard = !fromConversation && !fromMyListings && !fromAdmin && !fromDashboardWishlist && !fromWishlist && locationState?.fromDashboard === true;
  const fromBrowseViaLogin = !fromConversation && !fromMyListings && !fromAdmin && !fromDashboardWishlist && !fromWishlist && !fromDashboard && shouldReturnToBrowse;

  const normalizeListing = (data) => ({
    ...data,
    createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
    updatedAt: data.updatedAt ? new Date(data.updatedAt) : new Date(),
  });

  const prefetchedItem = locationState?.prefetchedItem;
  const hasMatchingPrefetchedItem = prefetchedItem && String(prefetchedItem.id) === String(id);
  const [item, setItem] = useState(() => (
    hasMatchingPrefetchedItem ? normalizeListing(prefetchedItem) : null
  ));
  const [loadingItem, setLoadingItem] = useState(!hasMatchingPrefetchedItem);

  useEffect(() => {
    if (!id || !isValidListingId(id)) {
      setItem(null);
      setLoadingItem(false);
      return;
    }
    if (!hasMatchingPrefetchedItem) {
      setLoadingItem(true);
    }
    fetchListingById(id)
      .then((data) => {
        if (!data) {
          setItem(null);
        } else {
          setItem(normalizeListing(data));
        }
      })
      .catch(() => setItem(null))
      .finally(() => setLoadingItem(false));
  }, [id, hasMatchingPrefetchedItem]);

  useEffect(() => {
    setSelectedImageIndex(0);
  }, [item?.id]);

  useEffect(() => {
    handledMissingItemRef.current = false;
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const applyLivePatch = (patch) => {
      if (String(patch.id) !== String(id)) return;
      if (patch.deleted) {
        setItem(null);
        return;
      }
      setItem((previous) => (previous ? patchListingRecord(previous, patch) : previous));
    };

    return subscribeListingUpdates(applyLivePatch);
  }, [id]);

  // Handle navigation when item is not found
  useEffect(() => {
    if (loadingItem || item || handledMissingItemRef.current) return;

    handledMissingItemRef.current = true;
    toast.error('Item not found or has been removed');

    const returnToConversation =
      locationState?.fromConversation === true || isConversationReturnActive();

    if (returnToConversation) {
      navigateBackToDashboardConversation(navigate);
      return;
    }

    navigate('/', { replace: true });
  }, [item, loadingItem, navigate, locationState]);

  if (loadingItem) {
    return (
      <div className="flex min-h-screen min-w-0 items-center justify-center bg-gray-50 px-4">
        <p className="break-words text-center text-gray-600">Loading item...</p>
      </div>
    );
  }

  if (!item) {
    return null;
  }

  const isOwnItem = user?.id === item.sellerId;
  const canMessageMarketplaceUsers = hasCapability('canMessageMarketplaceUsers');
  const canUseWishlist = hasCapability('canUseWishlist');
  const canModerateItems = hasCapability('canModerateItems');
  const isAdminDetailView = fromAdmin && canModerateItems;
  const showGranularListingStatus = isOwnItem || isAdminDetailView;
  const listingIsActiveForBuyers = item.status === 'approved';
  const showBuyerListingActions =
    user &&
    !isOwnItem &&
    ((listingIsActiveForBuyers && (canMessageMarketplaceUsers || canUseWishlist)) ||
      (!listingIsActiveForBuyers && canUseWishlist && isInWishlist(item.id)));

  const openMessageConversation = () => {
    const dashboardRole = 'buyer';
    prepareOpenConversationFromItem({
      itemId: item.id,
      otherUserId: item.sellerId,
      otherUserName: item.sellerName,
      dashboardRole,
    });
    setDashboardRole(dashboardRole);
    navigate('/dashboard', {
      state: buildOpenConversationNavigateState({
        itemId: item.id,
        otherUserId: item.sellerId,
        otherUserName: item.sellerName,
        dashboardRole,
      }),
    });
  };

  const handleSendMessage = async () => {
    if (!user) {
      toast.error('Please login to send messages');
      sessionStorage.setItem('itemDetailReturnPath', 'browse');
      navigate(`/login?redirect=/item/${id}`);
      return;
    }
    if (!listingIsActiveForBuyers) {
      toast.error('You can only message the seller while this listing is active');
      return;
    }
    if (!canMessageMarketplaceUsers) {
      toast.error('Your account cannot message marketplace sellers');
      return;
    }
    if (!message.trim()) {
      toast.error('Please enter a message');
      return;
    }
    try {
      await sendMessage({
        senderId: user.id,
        recipientId: item.sellerId,
        listingId: item.id,
        content: message.trim(),
      });
      setMessage('Hi, I am interested in this item.');
      setIsDialogOpen(false);
      toast.success('Message sent!', {
        description: 'Open your conversation or keep browsing.',
        duration: 12000,
        action: {
          label: 'View conversation',
          onClick: openMessageConversation,
        },
        cancel: {
          label: 'Dismiss',
        },
      });
    } catch {
      toast.error('Failed to send message');
    }
  };

  const handleWishlistToggle = async () => {
    if (!user) {
      toast.error('Please sign in to save items to your wishlist');
      sessionStorage.setItem('itemDetailReturnPath', 'browse');
      navigate(`/login?redirect=/item/${id}`);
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
    if (!listingIsActiveForBuyers && !inWishlist) {
      toast.error('This listing cannot be added to your wishlist');
      return;
    }

    try {
      await toggleWishlist(item.id, { price: item.price, status: item.status });
      toast.success(inWishlist ? 'Removed from wishlist' : 'Added to wishlist');
    } catch {
      toast.error('Failed to update wishlist');
    }
  };

  const handleApprove = async () => {
    if (!id) return;
    try {
      await updateListingStatus(id, 'approved');
      toast.success('Item approved successfully');
      if (fromAdmin) navigate('/admin');
      else window.location.reload();
    } catch {
      toast.error('Failed to approve item');
    }
  };

  const handleRejectClick = () => {
    setIsRejectDialogOpen(true);
    setRejectionReasons([]);
  };

  const handleRejectConfirm = async () => {
    if (!id) return;
    if (rejectionReasons.length === 0) {
      toast.error('Please select at least one rejection reason');
      return;
    }
    try {
      await updateListingStatus(id, 'rejected', rejectionReasons);
      toast.success('Item rejected with reasons provided');
      setIsRejectDialogOpen(false);
      setRejectionReasons([]);
      if (fromAdmin) navigate('/admin');
      else window.location.reload();
    } catch {
      toast.error('Failed to reject item');
    }
  };

  const handleReturnToReview = async () => {
    if (!id) return;
    try {
      await updateListingStatus(id, 'pending');
      toast.success('Item returned to pending review');
      navigate('/admin');
    } catch {
      toast.error('Failed to return item to review');
    }
  };

  const toggleRejectionReason = (reason) => {
    setRejectionReasons(prev =>
      prev.includes(reason)
        ? prev.filter(r => r !== reason)
        : [...prev, reason]
    );
  };

  const listingImages = item.images && item.images.length > 0 ? item.images : [];
  const canBrowseImages = listingImages.length > 1;
  const currentImage = listingImages[selectedImageIndex] || listingImages[0];

  const showPreviousImage = () => {
    if (!canBrowseImages) return;
    setSelectedImageIndex((prev) => (prev - 1 + listingImages.length) % listingImages.length);
  };

  const showNextImage = () => {
    if (!canBrowseImages) return;
    setSelectedImageIndex((prev) => (prev + 1) % listingImages.length);
  };

  const handleMainImageTouchStart = (e) => {
    if (!canBrowseImages) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleMainImageTouchEnd = (e) => {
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
      if (deltaX > 0) {
        showPreviousImage();
      } else {
        showNextImage();
      }
    }

    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  return (
    <div className="min-h-screen min-w-0 bg-gray-50 py-8">
      <div className="mx-auto max-w-7xl min-w-0 px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        {fromMyListings ? (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => {
              navigateBackWithFallback(navigate, '/dashboard', { fallbackState: { returnToListings: true } });
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to My Listings
          </Button>
        ) : fromConversation ? (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => navigateBackToDashboardConversation(navigate)}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Conversation
          </Button>
        ) : fromDashboardWishlist ? (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => {
              sessionStorage.removeItem('fromDashboardWishlist');
              navigate('/dashboard', {
                replace: true,
                state: { openWishlistTab: true, dashboardRole: 'buyer' },
              });
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to My Wishlist
          </Button>
        ) : fromWishlist ? (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => {
              sessionStorage.removeItem('fromWishlist');
              navigate('/wishlist', {
                replace: true,
                state: { fromWishlistReturn: true },
              });
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Wishlist
          </Button>
        ) : fromAdmin ? (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => {
              navigateBackWithFallback(navigate, '/admin', {
                cleanup: () => sessionStorage.removeItem('fromAdmin'),
              });
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to {adminTabName}
          </Button>
        ) : fromDashboard ? (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => {
              navigateBackWithFallback(navigate, '/dashboard');
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        ) : (
          <Button
            variant="ghost"
            className="mb-6 h-auto max-w-full justify-start whitespace-normal text-left"
            onClick={() => {
              const cleanup = () => {
                if (shouldReturnToBrowse) {
                  sessionStorage.removeItem('itemDetailReturnPath');
                }
              };
              cleanup();
              // Replace avoids stacking duplicate home entries; fromItemPage lets Home restore
              // filters, page, and scroll from sessionStorage without fighting the global ScrollToTop.
              navigate('/', { replace: true, state: { fromItemPage: true } });
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Browse
          </Button>
        )}


        <div className="grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Images */}
          <div className="min-w-0 space-y-4">
            <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
              <img
                src={currentImage}
                alt={item.title}
                className="w-full h-full object-cover"
                onTouchStart={handleMainImageTouchStart}
                onTouchEnd={handleMainImageTouchEnd}
                style={{ touchAction: 'pan-y' }}
              />
              {canBrowseImages && (
                <>
                  <button
                    type="button"
                    onClick={showPreviousImage}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
                    aria-label="View previous image"
                  >
                    <ChevronLeft className="h-5 w-5 text-gray-700" />
                  </button>
                  <button
                    type="button"
                    onClick={showNextImage}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
                    aria-label="View next image"
                  >
                    <ChevronRight className="h-5 w-5 text-gray-700" />
                  </button>
                  <div className="absolute bottom-3 right-3 rounded bg-black/60 px-2 py-1 text-xs text-white">
                    {selectedImageIndex + 1} / {listingImages.length}
                  </div>
                </>
              )}
            </div>
            {canBrowseImages && (
              <div className="flex flex-wrap justify-center gap-2">
                {listingImages.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`aspect-square overflow-hidden rounded-lg bg-gray-100 border-2 ${
                      selectedImageIndex === idx ? 'border-[#442C8B]' : 'border-transparent'
                    }`}
                    style={{ width: 'calc(20% - 0.4rem)' }}
                    aria-label={`View image ${idx + 1}`}
                  >
                    <img src={img} alt={`${item.title} ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="min-w-0">
            <div className="min-w-0 bg-white rounded-lg p-6 shadow-sm">
              {/* Title Section */}
              <div className="mb-6 min-w-0">
                <h1 className="text-3xl font-bold text-gray-900 mb-3 break-words">
                  {item.title}
                </h1>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="max-w-full whitespace-normal break-words">
                    {item.category}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={`max-w-full whitespace-normal break-words ${getConditionBadgeClassName(item.condition)}`}
                  >
                    {item.condition}
                  </Badge>
                  {item.courseCode && (
                    <Badge className="max-w-full whitespace-normal break-words bg-blue-600">
                      {item.courseCode}
                    </Badge>
                  )}
                  {showGranularListingStatus ? (
                    <>
                      {item.status === 'pending' && (
                        <Badge className="bg-yellow-600">
                          <Clock className="h-3 w-3 mr-1" />
                          Pending Approval
                        </Badge>
                      )}
                      {item.status === 'sold' && (
                        <Badge className="bg-gray-600">
                          <Package className="h-3 w-3 mr-1" />
                          Sold
                        </Badge>
                      )}
                      {item.status === 'approved' && (
                        <Badge className="bg-green-600">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Approved
                        </Badge>
                      )}
                      {item.status === 'rejected' && (
                        <Badge variant="destructive">
                          <XCircle className="h-3 w-3 mr-1" />
                          Rejected
                        </Badge>
                      )}
                    </>
                  ) : listingIsActiveForBuyers ? null : (
                    <Badge variant="secondary" className="border-gray-300 bg-gray-100 text-gray-800">
                      Not Available
                    </Badge>
                  )}
                </div>
              </div>

              {/* Price Section - Visually Separated */}
              <div className="mb-6 rounded-lg border border-purple-200 bg-purple-50 p-4">
                <div className="flex min-w-0 flex-wrap items-baseline gap-3">
                  {item.originalPrice && item.originalPrice !== item.price ? (
                    <>
                      <p className="min-w-0 break-words text-4xl font-bold text-purple-600">
                        {formatUsdPrice(item.price)}
                      </p>
                      <p className="min-w-0 break-words text-2xl text-gray-500 line-through">
                        {formatUsdPrice(item.originalPrice)}
                      </p>
                      {item.price < item.originalPrice ? (
                        <span className="rounded bg-green-100 px-2 py-1 text-sm font-medium text-green-700">
                          Price Reduced
                        </span>
                      ) : (
                        <span className="rounded bg-orange-100 px-2 py-1 text-sm font-medium text-orange-700">
                          Price Increased
                        </span>
                      )}
                    </>
                  ) : (
                    <p className="min-w-0 break-words text-4xl font-bold text-purple-600">
                      {formatUsdPrice(item.price)}
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4 mb-6">
                <h2 className="font-semibold text-lg mb-2">Description</h2>
                <p className="whitespace-pre-line break-words text-gray-700">
                  {item.description}
                </p>
              </div>

              <div
                className={`space-y-3 border-t border-gray-200 pt-4 ${
                  !showGranularListingStatus && !listingIsActiveForBuyers ? 'mb-4' : 'mb-8'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2 text-gray-600">
                  <Calendar className="mt-0.5 h-5 w-5 shrink-0" />
                  <span className="min-w-0 break-words">
                    Posted {item.createdAt.toLocaleDateString()}
                  </span>
                </div>
                <div className="flex min-w-0 items-start gap-2 text-gray-600">
                  <User className="mt-0.5 h-5 w-5 shrink-0" />
                  <span className="min-w-0 break-words">Seller: {item.sellerName}</span>
                </div>
              </div>

              {!showGranularListingStatus && !listingIsActiveForBuyers && (
                <div className="mb-8 rounded-lg border border-gray-200 bg-gray-50 p-4">
                  <p className="break-words text-sm text-gray-700">
                    This listing is not available on the marketplace right now.
                  </p>
                </div>
              )}

              {showBuyerListingActions && (
                <div className="space-y-3">
                  {listingIsActiveForBuyers && canMessageMarketplaceUsers && (
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="w-full" size="lg">
                          <MessageCircle className="h-5 w-5 mr-2" />
                          Contact Seller
                        </Button>
                      </DialogTrigger>
                      <DialogContent
                        onOpenAutoFocus={(event) => {
                          event.preventDefault();
                          focusMessageAtEnd();
                        }}
                      >
                        <DialogHeader>
                          <DialogTitle>Send Message to Seller</DialogTitle>
                          <DialogDescription className="min-w-0 break-words">
                            Send a message to {item.sellerName} about this item
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 pt-4">
                          <div className="space-y-2">
                            <Label htmlFor="message">Your Message</Label>
                            <Textarea
                              id="message"
                              ref={messageTextareaRef}
                              placeholder="Hi, I'm interested in this item..."
                              value={message}
                              onChange={(e) => setMessage(e.target.value)}
                              rows={5}
                            />
                          </div>
                          <Button onClick={handleSendMessage} className="w-full">
                            Send Message
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}

                  {listingIsActiveForBuyers && canUseWishlist && (
                    <Button
                      variant="outline"
                      className="w-full"
                      size="lg"
                      onClick={handleWishlistToggle}
                    >
                      <Heart
                        className={`h-5 w-5 mr-2 ${
                          isInWishlist(item.id)
                            ? 'fill-red-500 text-red-500'
                            : ''
                        }`}
                      />
                      {isInWishlist(item.id) ? 'Remove from Wishlist' : 'Add to Wishlist'}
                    </Button>
                  )}

                  {!listingIsActiveForBuyers && canUseWishlist && isInWishlist(item.id) && (
                    <Button
                      variant="outline"
                      className="w-full"
                      size="lg"
                      onClick={handleWishlistToggle}
                    >
                      <Heart className="h-5 w-5 mr-2 fill-red-500 text-red-500" />
                      Remove from Wishlist
                    </Button>
                  )}
                </div>
              )}

              {isOwnItem && (
                <div className="space-y-4 mt-6">
                  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                    <p className="break-words text-sm text-indigo-800">
                      You are viewing your own listing.
                    </p>
                  </div>

                  {item.status === 'pending' && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <p className="flex min-w-0 items-start gap-2 text-sm text-blue-800">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="min-w-0 break-words">
                          This listing is pending approval and cannot be edited until it is approved. You can delete it below to withdraw it.
                        </span>
                      </p>
                    </div>
                  )}

                  {item.status === 'rejected' && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <div className="flex items-start gap-2">
                        <XCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <h3 className="mb-1 break-words font-semibold text-red-900">Listing Rejected</h3>
                          {item.rejectionReasons && item.rejectionReasons.length > 0 && (
                            <div className="mb-3">
                              <p className="text-sm font-medium text-red-900 mb-1">Reasons:</p>
                              <ul className="list-disc list-inside space-y-0.5">
                                {item.rejectionReasons.map((reason, idx) => (
                                  <li key={idx} className="break-words text-sm text-red-800">
                                    {reason}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {item.status === 'sold' && (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <p className="flex min-w-0 items-start gap-2 text-sm text-gray-800">
                        <Package className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="min-w-0 break-words">
                          This listing is marked sold. Use Mark Available to reopen it, or Delete to remove it permanently.
                        </span>
                      </p>
                    </div>
                  )}

                  <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
                    {(item.status === 'approved' || item.status === 'rejected') && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="w-full min-h-11 touch-manipulation border-yellow-300 text-yellow-600 hover:bg-yellow-50 hover:text-yellow-700 sm:w-auto"
                        asChild
                      >
                        <Link
                          to={`/edit-item/${item.id}`}
                          state={{ fromItemDetail: true }}
                        >
                          <Edit className="h-5 w-5" />
                          Edit
                        </Link>
                      </Button>
                    )}

                    {item.status === 'approved' && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="w-full min-h-11 touch-manipulation border-blue-300 text-blue-600 hover:bg-blue-50 hover:text-blue-700 sm:w-auto"
                        onClick={() => setIsMarkSoldDialogOpen(true)}
                      >
                        <Package className="h-5 w-5" />
                        Mark Sold
                      </Button>
                    )}

                    {item.status === 'sold' && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="w-full min-h-11 touch-manipulation border-purple-300 text-purple-600 hover:bg-purple-50 hover:text-purple-700 sm:w-auto"
                        onClick={() => setIsMarkAvailableDialogOpen(true)}
                      >
                        <ArchiveRestore className="h-5 w-5" />
                        Mark Available
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full min-h-11 touch-manipulation border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 sm:w-auto"
                      onClick={() => setDeleteListingDialogOpen(true)}
                    >
                      <Trash2 className="h-5 w-5" />
                      Delete
                    </Button>
                  </div>

                  <AlertDialog open={isMarkSoldDialogOpen} onOpenChange={setIsMarkSoldDialogOpen}>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Mark listing as sold?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This hides your listing from active shoppers. You can mark it available again later.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                        <AlertDialogCancel className="min-h-11 w-full touch-manipulation sm:mt-0 sm:w-auto">
                          Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                          className="min-h-11 w-full touch-manipulation bg-orange-600 hover:bg-orange-700 sm:w-auto"
                          onClick={async () => {
                            try {
                              await updateListingStatus(item.id, 'sold');
                              toast.success('Item marked as sold');
                              setIsMarkSoldDialogOpen(false);
                              window.location.reload();
                            } catch {
                              toast.error('Failed to mark as sold');
                            }
                          }}
                        >
                          Mark sold
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <AlertDialog open={isMarkAvailableDialogOpen} onOpenChange={setIsMarkAvailableDialogOpen}>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Mark listing as available?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will show your listing in the marketplace again for buyers to see.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                        <AlertDialogCancel className="min-h-11 w-full touch-manipulation sm:mt-0 sm:w-auto">
                          Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                          className="min-h-11 w-full touch-manipulation bg-purple-600 hover:bg-purple-700 sm:w-auto"
                          onClick={async () => {
                            try {
                              await updateListingStatus(item.id, 'approved');
                              toast.success('Item marked as available again');
                              setIsMarkAvailableDialogOpen(false);
                              window.location.reload();
                            } catch {
                              toast.error('Failed to update listing');
                            }
                          }}
                        >
                          Mark available
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <AlertDialog open={deleteListingDialogOpen} onOpenChange={setDeleteListingDialogOpen}>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this listing?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete the listing and all its messages. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                        <AlertDialogCancel className="min-h-11 w-full touch-manipulation sm:mt-0 sm:w-auto">
                          Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                          className="min-h-11 w-full touch-manipulation bg-red-600 hover:bg-red-700 sm:w-auto"
                          onClick={async () => {
                            if (!user || !item) return;
                            try {
                              await deleteListing(item.id, user.id);
                              toast.success('Listing deleted');
                              setDeleteListingDialogOpen(false);
                              sessionStorage.setItem('dashboardReturnToListings', 'true');
                              navigate('/dashboard', { state: { returnToListings: true } });
                            } catch {
                              toast.error('Failed to delete listing');
                            }
                          }}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              )}

              {/* Admin Controls for Pending Items */}
              {canModerateItems && item.status === 'pending' && (
                <div className="space-y-3 mt-6">
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-4">
                    <p className="mb-3 flex min-w-0 items-start gap-2 text-sm text-purple-800">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="min-w-0 break-words">Admin Review Required</span>
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        className="w-full bg-green-600 hover:bg-green-700 sm:flex-1"
                        size="lg"
                        onClick={() => setIsApproveDialogOpen(true)}
                      >
                        <CheckCircle className="h-5 w-5 mr-2" />
                        Approve
                      </Button>
                      <Button
                        variant="destructive"
                        className="w-full sm:flex-1"
                        size="lg"
                        onClick={handleRejectClick}
                      >
                        <XCircle className="h-5 w-5 mr-2" />
                        Reject
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Admin Controls for Approved Items */}
              {canModerateItems && fromAdmin && item.status === 'approved' && (
                <div className="space-y-3 mt-6">
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-4">
                    <p className="mb-3 flex min-w-0 items-start gap-2 text-sm text-purple-800">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="min-w-0 break-words">Admin Actions</span>
                    </p>
                    <div className="flex w-full flex-col gap-2 sm:flex-row">
                      <Button
                        className="w-full bg-yellow-600 hover:bg-yellow-700 sm:flex-1"
                        size="lg"
                        onClick={() => setIsReturnToReviewDialogOpen(true)}
                      >
                        <RotateCcw className="h-5 w-5 mr-2" />
                        Return to Review
                      </Button>
                      <Button
                        variant="destructive"
                        className="w-full sm:flex-1"
                        size="lg"
                        onClick={handleRejectClick}
                      >
                        <XCircle className="h-5 w-5 mr-2" />
                        Reject
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {!user && listingIsActiveForBuyers && (
                <div className="space-y-3 mt-6">
                  <Link 
                    to={`/login?redirect=/item/${id}`}
                    onClick={() => {
                      sessionStorage.setItem('itemDetailReturnPath', 'browse');
                    }}
                  >
                    <Button className="w-full" size="lg">
                      Login to Contact Seller
                    </Button>
                  </Link>
                  <p className="break-words pt-2 text-center text-sm text-gray-600">
                    Don't have an account?{' '}
                    <Link 
                      to={`/register?redirect=/item/${id}`} 
                      className="text-purple-600 hover:text-purple-700 font-medium"
                      onClick={() => {
                        sessionStorage.setItem('itemDetailReturnPath', 'browse');
                      }}
                    >
                      Register here
                    </Link>
                  </p>
                </div>
              )}
            </div>

            {/* Safety Tips */}
            {!isAdminDetailView && (
              <div className="mt-6 min-w-0 break-words rounded-lg border border-yellow-200 bg-yellow-50 p-4">
                <h3 className="mb-2 font-semibold text-yellow-900">Safety Tips</h3>
                <ul className="space-y-1 text-sm text-yellow-800">
                  <li>• Meet in a public place on campus</li>
                  <li>• Inspect the item before payment</li>
                  <li>• Never share personal financial information</li>
                  <li>• Report suspicious activity to campus security</li>
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Rejection Dialog */}
        <AlertDialog open={isApproveDialogOpen} onOpenChange={setIsApproveDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Approve Item?</AlertDialogTitle>
              <AlertDialogDescription>
                This will make the listing visible in the marketplace immediately.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleApprove}
                className="bg-green-600 hover:bg-green-700"
              >
                Approve
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Rejection Dialog */}
        <AlertDialog
          open={isRejectDialogOpen}
          onOpenChange={(open) => {
            setIsRejectDialogOpen(open);
            if (!open) setRejectionReasons([]);
          }}
        >
          <AlertDialogContent className="max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle>Reject Item Listing</AlertDialogTitle>
              <AlertDialogDescription>
                Please select one or more reasons for rejecting this item. The seller will be notified and the listing will be removed in 24 hours.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-4 py-4">
              {REJECTION_REASONS.map((reason) => (
                <div key={reason} className="flex min-w-0 items-start gap-2">
                  <Checkbox
                    id={reason}
                    className="mt-0.5 shrink-0"
                    checked={rejectionReasons.includes(reason)}
                    onCheckedChange={() => toggleRejectionReason(reason)}
                  />
                  <Label
                    htmlFor={reason}
                    className="min-w-0 flex-1 cursor-pointer break-words text-sm font-normal"
                  >
                    {reason}
                  </Label>
                </div>
              ))}
            </div>
            <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
              <AlertDialogCancel className="min-h-11 w-full touch-manipulation sm:mt-0 sm:w-auto">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleRejectConfirm}
                disabled={rejectionReasons.length === 0}
                className="min-h-11 w-full touch-manipulation bg-red-600 hover:bg-red-700 disabled:opacity-50 sm:w-auto"
              >
                Reject Item
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={isReturnToReviewDialogOpen} onOpenChange={setIsReturnToReviewDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Return Item to Review?</AlertDialogTitle>
              <AlertDialogDescription>
                This will move the item back to pending status. It will be removed from the active marketplace and queued for re-review.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleReturnToReview}
                className="bg-yellow-600 hover:bg-yellow-700"
              >
                Return to Review
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}