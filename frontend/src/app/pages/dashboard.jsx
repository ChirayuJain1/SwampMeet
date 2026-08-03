import React, { useState, useRef } from 'react';

const SOURCE_PREFIXES = {
  '[Contact Support]': 'Contact Support',
  '[Contact Support - Buyer]': 'Contact Support (Buyer)',
  '[Contact Support - Seller]': 'Contact Support (Seller)',
  '[Report an Issue]': 'Report an Issue',
  '[Admin Message]': 'Message from Admin',
};
const parseMessageSource = (content = '') => {
  for (const [prefix, label] of Object.entries(SOURCE_PREFIXES)) {
    if (content.startsWith(prefix + '\n')) {
      return { label, body: content.slice(prefix.length + 1) };
    }
  }
  return { label: null, body: content };
};
import { useNavigate, Link, useLocation } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { fetchListingById, fetchMyListings, fetchMessages, updateListingStatus, markMessageAsRead, sendMessage, sendSupportMessage, deleteListing, deleteMessage } from '../services/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle,} from '../components/ui/alertDialog';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Package, MessageCircle, Send, Clock, CheckCircle, XCircle, Mail, MailOpen, AlertTriangle, Trash2, ShoppingCart, Store, Eye, Edit, ArchiveRestore, TrendingDown, ChevronDown, Heart } from 'lucide-react';
import { toast } from 'sonner';
import { onNewMessage, onMessageDeleted } from '../services/socket';
import { useWishlist } from '../contexts/wishlistContext';
import {
  applyListingPatch,
  shouldRefetchMyListingsForPatch,
  subscribeListingUpdates,
} from '../utils/listingLiveUpdates';
import { formatUsdPrice } from '../utils/formatPrice';
import { getMessageDisplayText, sameUserId } from '../utils/messageDisplay';
import { isValidListingId } from '../utils/listingFormValidation';
import { hasPendingConversationReturn } from '../utils/navigationSession';
import {
  applyWindowScrollY,
  clearConversationReturnSession,
  CONVERSATION_RETURN_KEYS,
  isConversationReturnActive,
  parseStoredInt,
  persistConversationReturnSnapshot,
  readConversationReturnSnapshot,
  readRestoreDashboardRole,
  retryScrollUntilSettled,
  buildOpenBootstrapId,
  buildReturnBootstrapId,
  shouldOpenConversation,
  shouldRestoreConversationReturn,
  syncConversationOpenSnapshot,
  syncConversationReturnSnapshot,
} from '../utils/dashboardConversationReturn';
import {
  countBuyerModeMessageNotifications,
  countBuyerModeNotifications,
  countSellerModeMessageNotifications,
  countSellerModeNotifications,
  dashboardToggleAlertBadgeClassName,
  formatAlertCount,
  isBuyerScopeConversation,
  isSellerScopeConversation,
  isUnseenApprovedListing,
  isUnseenRejectedListing,
  applyListingAlertTransition,
  notifyDashboardNotificationsUpdated,
  readSeenApprovalIds,
  readSeenRejectionIds,
  seedListingStatusSnapshot,
  writeSeenApprovalIds,
  writeSeenRejectionIds,
} from '../utils/alertCount';
const THREAD_BOTTOM_THRESHOLD_PX = 80;

/** Match admin listing tables: scroll container, header strip, cell baselines */
const LISTING_TABLE_CONTAINER_CLASS = 'overflow-x-auto rounded-lg border border-gray-200 bg-white';
const LISTING_TABLE_CLASS = 'min-w-[1100px] table-fixed border-collapse';
const LISTING_TABLE_HEADER_CLASS = 'bg-gray-50/80';
const LISTING_TABLE_HEAD_BASE_CLASS =
  'min-w-0 whitespace-nowrap align-middle font-medium text-gray-700';
const LISTING_TABLE_CELL_BASE_CLASS = 'align-top min-w-0 overflow-hidden whitespace-normal';

/** Stat cards: avoid flex/grid squeeze clipping large numerals (e.g. 0) on the left */
const DASHBOARD_STAT_ROW_CLASS = 'flex items-center justify-between gap-3';
const DASHBOARD_STAT_METRICS_CLASS = 'shrink-0 overflow-visible';
const DASHBOARD_STAT_VALUE_CLASS =
  'text-3xl font-bold tabular-nums leading-tight text-gray-900 overflow-visible';

/** Legacy sessionStorage used "active" for approved; "all" tab was removed */
function normalizeDashboardStatusFilter(value) {
  if (value === 'active' || value === 'all') return 'approved';
  return value || 'approved';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, dashboardRole, setDashboardRole, hasCapability } = useAuth();
  const canAccessAdmin = hasCapability('canAccessAdmin');

  const [selectedConversationKey, setSelectedConversationKey] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [listingActionSelections, setListingActionSelections] = useState({});
  const [listingToDelete, setListingToDelete] = useState(null);
  const [listingToMarkSold, setListingToMarkSold] = useState(null);
  const [listingToMarkAvailable, setListingToMarkAvailable] = useState(null);
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [seenRejectionIds, setSeenRejectionIds] = useState(() => readSeenRejectionIds());
  const [seenApprovalIds, setSeenApprovalIds] = useState(() => readSeenApprovalIds());
  const [showApprovalAlertMessage, setShowApprovalAlertMessage] = useState(false);
  const [showRejectionAlertMessage, setShowRejectionAlertMessage] = useState(false);
  const [approvalAlertCount, setApprovalAlertCount] = useState(0);

  const messageThreadRef = useRef(null);
  const messagesEndRef = useRef(null);
  const isThreadNearBottomRef = useRef(true);
  const messagesTabScrollYRef = useRef(0);
  const [showScrollToRecent, setShowScrollToRecent] = useState(false);
  const pendingConversationRestoreRef = useRef(null);
  const pendingPageScrollRef = useRef(null);
  const pendingThreadScrollRef = useRef(null);
  const suppressThreadAutoScrollRef = useRef(false);
  const conversationReturnFinalizedRef = useRef(false);
  const openConversationRetryRef = useRef(false);
  const conversationOpenBootstrapIdRef = useRef(null);
  const conversationReturnBootstrapIdRef = useRef(null);
  const navRoleAppliedKeyRef = useRef(null);
  /** Page scroll to re-apply after modal mount (session may be cleared before layout runs). */
  const savedReturnPageScrollRef = useRef(null);
  const returnRestoreProgressRef = useRef({
    pageScrollDone: true,
    modalOpen: false,
    threadScrollDone: true,
  });
  const markedReadInOpenConvRef = useRef(new Set());
  /** Approved listing ids alerted during the current seller-mode visit (message count). */
  const sellerSessionApprovedIdsRef = useRef(new Set());
  // After "return to listings", avoid forcing tab from role once — but once the user
  // changes buyer/seller or opens Messages, role changes must sync again. Otherwise
  // buyer mode can keep activeTab "listings" while listings content is not rendered.
  const skipRoleToTabSyncRef = useRef(
    Boolean(
        location.state?.returnToListings ||
        location.state?.afterPostItem ||
        location.state?.returnToConversation ||
        location.state?.openConversation ||
        location.state?.openWishlistTab ||
        sessionStorage.getItem('dashboardReturnToListings') === 'true' ||
        hasPendingConversationReturn() ||
        shouldOpenConversation(location.state)
    )
  );

  const initialReturnState = useRef(
    location.state?.returnToListings ||
      location.state?.afterPostItem ||
      sessionStorage.getItem('dashboardReturnToListings') === 'true'
  );

  const [activeTab, setActiveTab] = useState(() => {
    if (initialReturnState.current) return 'listings';
    if (location.state?.openWishlistTab) return 'wishlist';
    if (
      location.state?.returnToConversation ||
      shouldOpenConversation(location.state) ||
      hasPendingConversationReturn()
    ) {
      return 'messages';
    }
    const role = localStorage.getItem('sfsu-marketplace-dashboard-role') || 'buyer';
    return role === 'buyer' ? 'messages' : 'listings';
  });

  const [sortField, setSortField] = useState(() => {
    if (initialReturnState.current) return sessionStorage.getItem('dashboardSortField') || 'posted';
    return 'posted';
  });

  const [sortOrder, setSortOrder] = useState(() => {
    if (initialReturnState.current) return sessionStorage.getItem('dashboardSortOrder') || 'desc';
    return 'desc';
  });

  const [statusFilter, setStatusFilter] = useState(() => {
    if (initialReturnState.current) {
      return normalizeDashboardStatusFilter(sessionStorage.getItem('dashboardStatusFilter'));
    }
    return 'approved';
  });

  const [myItems, setMyItems] = React.useState([]);
  const [allMessages, setAllMessages] = React.useState([]);
  const [myListingsHydrated, setMyListingsHydrated] = React.useState(false);
  const [messagesHydrated, setMessagesHydrated] = React.useState(false);
  const [wishlistItems, setWishlistItems] = React.useState([]);
  const [wishlistItemsLoading, setWishlistItemsLoading] = React.useState(false);

  const {
    wishlistNotificationCount,
    priceDropCount,
    unavailableCount,
    wishlistItemIds,
    clearWishlistChanges,
    getWishlistPriceDisplay,
    loadWishlistListings,
    removeFromWishlist,
    addToWishlist,
  } = useWishlist();

  const resetConversationBootstrapRefs = React.useCallback(() => {
    conversationOpenBootstrapIdRef.current = null;
    conversationReturnBootstrapIdRef.current = null;
  }, []);

  const finalizeConversationReturnRestore = React.useCallback(() => {
    if (conversationReturnFinalizedRef.current) return;
    conversationReturnFinalizedRef.current = true;
    pendingPageScrollRef.current = null;
    pendingThreadScrollRef.current = null;
    savedReturnPageScrollRef.current = null;
    suppressThreadAutoScrollRef.current = false;
    skipRoleToTabSyncRef.current = false;
    returnRestoreProgressRef.current = {
      pageScrollDone: true,
      modalOpen: false,
      threadScrollDone: true,
    };
    clearConversationReturnSession();
    resetConversationBootstrapRefs();
  }, [resetConversationBootstrapRefs]);

  const tryCompleteConversationReturn = React.useCallback(() => {
    if (!isConversationReturnActive() || conversationReturnFinalizedRef.current) return;
    const progress = returnRestoreProgressRef.current;
    if (!progress.modalOpen || !progress.pageScrollDone || !progress.threadScrollDone) {
      return;
    }
    finalizeConversationReturnRestore();
  }, [finalizeConversationReturnRestore]);

  // Apply router/session role once per navigation — do not override manual toggle later.
  React.useLayoutEffect(() => {
    if (navRoleAppliedKeyRef.current === location.key) return;

    const roleFromNav =
      location.state?.dashboardRole === 'buyer' || location.state?.dashboardRole === 'seller'
        ? location.state.dashboardRole
        : null;
    if (roleFromNav) {
      setDashboardRole(roleFromNav);
      navRoleAppliedKeyRef.current = location.key;
      return;
    }
    if (
      !shouldOpenConversation(location.state) &&
      !hasPendingConversationReturn() &&
      !location.state?.returnToConversation
    ) {
      return;
    }

    const savedRole = readRestoreDashboardRole();
    if (savedRole) {
      setDashboardRole(savedRole);
    } else if (shouldOpenConversation(location.state)) {
      setDashboardRole('buyer');
    }
    navRoleAppliedKeyRef.current = location.key;
  }, [
    location.key,
    location.state?.dashboardRole,
    location.state?.openConversation,
    location.state?.returnToConversation,
    setDashboardRole,
  ]);

  React.useEffect(() => {
    if (skipRoleToTabSyncRef.current) return;
    setActiveTab(dashboardRole === 'buyer' ? 'messages' : 'listings');
  }, [dashboardRole]);

  const clearDashboardNavigationState = React.useCallback(() => {
    if (
      location.state?.openConversation ||
      location.state?.returnToConversation ||
      location.state?.conversationItemId
    ) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);

  const beginConversationOpen = React.useCallback(
    (locationState) => {
      const snapshot = readConversationReturnSnapshot(locationState);
      if (!syncConversationOpenSnapshot(snapshot)) return false;

      conversationReturnFinalizedRef.current = true;
      openConversationRetryRef.current = false;
      skipRoleToTabSyncRef.current = false;
      setActiveTab('messages');
      setDashboardRole(snapshot.dashboardRole ?? 'buyer');

      setSelectedConversationKey(null);
      setReplyMessage('');
      pendingConversationRestoreRef.current = {
        itemId: snapshot.itemId,
        otherUserId: snapshot.otherUserId,
      };
      pendingPageScrollRef.current = null;
      pendingThreadScrollRef.current = null;
      savedReturnPageScrollRef.current = null;
      suppressThreadAutoScrollRef.current = false;
      returnRestoreProgressRef.current = {
        pageScrollDone: true,
        modalOpen: false,
        threadScrollDone: true,
      };
      return true;
    },
    [setDashboardRole]
  );

  const beginConversationReturn = React.useCallback(
    (locationState) => {
      const snapshot = readConversationReturnSnapshot(locationState);
      if (!syncConversationReturnSnapshot(snapshot)) return false;

      conversationReturnFinalizedRef.current = false;
      openConversationRetryRef.current = false;
      skipRoleToTabSyncRef.current = true;
      setActiveTab('messages');
      setDashboardRole(snapshot.dashboardRole ?? 'buyer');

      setSelectedConversationKey(null);
      setReplyMessage('');

      savedReturnPageScrollRef.current = snapshot.pageScrollY;

      const needsPageScroll = snapshot.pageScrollY != null;
      const needsThreadScroll = snapshot.threadScrollTop != null;

      returnRestoreProgressRef.current = {
        pageScrollDone: !needsPageScroll,
        modalOpen: false,
        threadScrollDone: !needsThreadScroll,
      };

      pendingConversationRestoreRef.current = {
        itemId: snapshot.itemId,
        otherUserId: snapshot.otherUserId,
      };
      pendingPageScrollRef.current = needsPageScroll ? snapshot.pageScrollY : null;
      pendingThreadScrollRef.current = needsThreadScroll ? snapshot.threadScrollTop : null;
      suppressThreadAutoScrollRef.current = needsThreadScroll;
      return true;
    },
    [setDashboardRole]
  );

  React.useEffect(() => {
    const locationState = location.state;

    if (shouldRestoreConversationReturn(locationState)) {
      const snapshot = readConversationReturnSnapshot(locationState);
      const bootstrapId = buildReturnBootstrapId(location.key, snapshot);
      if (conversationReturnBootstrapIdRef.current !== bootstrapId) {
        conversationReturnBootstrapIdRef.current = bootstrapId;
        if (beginConversationReturn(locationState)) {
          clearDashboardNavigationState();
        }
      }
      return;
    }

    if (shouldOpenConversation(locationState)) {
      const snapshot = readConversationReturnSnapshot(locationState);
      const bootstrapId = buildOpenBootstrapId(location.key, snapshot);
      if (conversationOpenBootstrapIdRef.current !== bootstrapId) {
        conversationOpenBootstrapIdRef.current = bootstrapId;
        if (beginConversationOpen(locationState)) {
          clearDashboardNavigationState();
        }
      }
      return;
    }

    if (initialReturnState.current) {
      setActiveTab('listings');
      const savedRole = readRestoreDashboardRole();
      if (savedRole) {
        setDashboardRole(savedRole);
        sessionStorage.removeItem('dashboardRestoreBuyerSeller');
      }
      return;
    }

    if (
      conversationOpenBootstrapIdRef.current ||
      conversationReturnBootstrapIdRef.current
    ) {
      return;
    }

    if (!isConversationReturnActive() && !shouldOpenConversation(locationState)) {
      sessionStorage.removeItem('dashboardSortField');
      sessionStorage.removeItem('dashboardSortOrder');
      sessionStorage.removeItem('dashboardStatusFilter');
      sessionStorage.removeItem('dashboardScrollPosition');
      sessionStorage.removeItem('dashboardReturnToListings');
      clearConversationReturnSession();
    }
  }, [
    location.key,
    location.state,
    beginConversationOpen,
    beginConversationReturn,
    clearDashboardNavigationState,
    setDashboardRole,
  ]);

  React.useEffect(() => {
    if (activeTab !== 'messages' || selectedConversationKey) return;

    const syncScroll = () => {
      messagesTabScrollYRef.current = window.scrollY;
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, [activeTab, selectedConversationKey]);

  React.useEffect(() => {
    if (!user) {
      setMyListingsHydrated(false);
      setMessagesHydrated(false);
      return;
    }

    setMyListingsHydrated(false);
    setMessagesHydrated(false);

    fetchMyListings(user.id)
      .then(items => {
        seedListingStatusSnapshot(items);
        setMyItems(
          items.map(i => ({
            ...i,
            createdAt: new Date(i.createdAt),
            updatedAt: new Date(i.updatedAt || i.createdAt),
          }))
        );
      })
      .catch(() => setMyItems([]))
      .finally(() => {
        setMyListingsHydrated(true);
        notifyDashboardNotificationsUpdated();
      });

    fetchMessages(user.id)
      .then(msgs =>
        setAllMessages(
          msgs.map(m => ({
            ...m,
            createdAt: new Date(m.createdAt),
          }))
        )
      )
      .catch(() => setAllMessages([]))
      .finally(() => {
        setMessagesHydrated(true);
        notifyDashboardNotificationsUpdated();
      });
  }, [user, refreshKey]);

  React.useEffect(() => {
    if (!user) return;

    const unsubscribeNew = onNewMessage((message) => {
      const normalizedMessage = {
        ...message,
        createdAt: new Date(message.createdAt),
      };

      setAllMessages((previousMessages) => {
        const withoutMatchingTemp = previousMessages.filter(
          (existingMessage) =>
            !existingMessage.isTemp ||
            !sameUserId(existingMessage.senderId, normalizedMessage.senderId) ||
            !sameUserId(existingMessage.recipientId, normalizedMessage.recipientId) ||
            String(existingMessage.itemId) !== String(normalizedMessage.itemId)
        );

        const alreadyExists = withoutMatchingTemp.some(
          (existingMessage) => existingMessage.id === normalizedMessage.id
        );

        if (alreadyExists) {
          return withoutMatchingTemp.map((existingMessage) =>
            existingMessage.id === normalizedMessage.id ? normalizedMessage : existingMessage
          );
        }

        return [...withoutMatchingTemp, normalizedMessage];
      });
    });

    const unsubscribeDeleted = onMessageDeleted((message) => {
      const normalizedMessage = {
        ...message,
        createdAt: new Date(message.createdAt),
      };

      setAllMessages((previousMessages) =>
        previousMessages.map((existingMessage) =>
          existingMessage.id === normalizedMessage.id ? normalizedMessage : existingMessage
        )
      );
    });

    return () => {
      unsubscribeNew();
      unsubscribeDeleted();
    };
  }, [user]);

  React.useEffect(() => {
    if (!user) return;

    const normalizeListingDates = (listing) => ({
      ...listing,
      createdAt: listing.createdAt instanceof Date ? listing.createdAt : new Date(listing.createdAt),
      updatedAt: listing.updatedAt instanceof Date ? listing.updatedAt : new Date(listing.updatedAt || listing.createdAt),
    });

    const applyLivePatch = (patch) => {
      const alertChanged = applyListingAlertTransition(patch);

      setMyItems((previousItems) => {
        const needsRefetch = shouldRefetchMyListingsForPatch(previousItems, patch, user.id);
        if (needsRefetch) {
          setRefreshKey((key) => key + 1);
          return previousItems;
        }
        return applyListingPatch(previousItems, patch).map(normalizeListingDates);
      });

      if (alertChanged) {
        setSeenApprovalIds(readSeenApprovalIds());
        setSeenRejectionIds(readSeenRejectionIds());
      }
      notifyDashboardNotificationsUpdated();
    };

    return subscribeListingUpdates(applyLivePatch);
  }, [user]);

  React.useEffect(() => {
    if (!user) return;

    const savedScrollPosition = sessionStorage.getItem('dashboardScrollPosition');
    if (!savedScrollPosition) return;

    const returnToListings = sessionStorage.getItem('dashboardReturnToListings') === 'true';
    const returnToConversation = isConversationReturnActive();

    const shouldRestoreListings =
      activeTab === 'listings' && returnToListings && myListingsHydrated;
    const shouldRestoreMessagesPageScroll =
      activeTab === 'messages' &&
      returnToConversation &&
      messagesHydrated &&
      !selectedConversationKey &&
      pendingPageScrollRef.current !== null;

    if (!shouldRestoreListings && !shouldRestoreMessagesPageScroll) return;

    const scrollY = shouldRestoreListings
      ? parseStoredInt(savedScrollPosition) ?? 0
      : pendingPageScrollRef.current;

    return retryScrollUntilSettled(
      () => applyWindowScrollY(scrollY, messagesTabScrollYRef),
      () => Math.abs(window.scrollY - scrollY) <= 2,
      {
        maxAttempts: 12,
        onComplete: (settled) => {
          if (!settled) return;
          if (shouldRestoreListings) {
            sessionStorage.removeItem('dashboardScrollPosition');
            sessionStorage.removeItem('dashboardReturnToListings');
          } else {
            pendingPageScrollRef.current = null;
            returnRestoreProgressRef.current.pageScrollDone = true;
            tryCompleteConversationReturn();
          }
        },
      }
    );
  }, [
    activeTab,
    myListingsHydrated,
    messagesHydrated,
    user,
    myItems,
    selectedConversationKey,
    tryCompleteConversationReturn,
  ]);


  const receivedMessages = allMessages.filter(m => sameUserId(m.recipientId, user?.id));

  const conversations = React.useMemo(() => {
    if (!user) return [];

    const map = new Map();

    allMessages.forEach(msg => {
      if (msg.isTemp) return;

      const isReceived = sameUserId(msg.recipientId, user.id);
      const otherUserId = isReceived ? msg.senderId : msg.recipientId;
      const otherUserName = isReceived ? msg.senderName : msg.recipientName;
      const otherUserRole = isReceived ? msg.senderRole : msg.recipientRole;
      const key = `${otherUserId}-${msg.itemId}`;

      if (!map.has(key)) {
        map.set(key, {
          otherUserId,
          otherUserName,
          otherUserRole,
          itemId: msg.itemId,
          itemTitle: msg.itemTitle,
          listingSellerId: msg.listingSellerId,
          messages: [],
          lastMessage: msg,
          unreadCount: 0,
        });
      }

      const conv = map.get(key);
      conv.messages.push(msg);

      if (msg.listingSellerId) {
        conv.listingSellerId = msg.listingSellerId;
      }

      if (msg.createdAt > conv.lastMessage.createdAt) {
        conv.lastMessage = msg;
      }

      if (isReceived && !msg.read) {
        conv.unreadCount++;
      }
    });

    return Array.from(map.values())
      .map(conv => ({
        ...conv,
        messages: conv.messages.sort((a, b) => a.createdAt - b.createdAt),
      }))
      .sort((a, b) => b.lastMessage.createdAt - a.lastMessage.createdAt);
  }, [allMessages, user]);

  const selectedConversation = React.useMemo(() => {
    if (!selectedConversationKey) return null;
    return (
      conversations.find(
        (conv) =>
          sameUserId(conv.otherUserId, selectedConversationKey.otherUserId) &&
          String(conv.itemId) === String(selectedConversationKey.itemId)
      ) ?? null
    );
  }, [conversations, selectedConversationKey]);

  const openThreadMessages = React.useMemo(() => {
    if (!selectedConversation || !user) return [];

    const pending = allMessages.filter(
      (msg) =>
        msg.isTemp &&
        sameUserId(msg.senderId, user.id) &&
        sameUserId(msg.recipientId, selectedConversation.otherUserId) &&
        String(msg.itemId) === String(selectedConversation.itemId)
    );

    return [...selectedConversation.messages, ...pending].sort(
      (a, b) => a.createdAt - b.createdAt
    );
  }, [selectedConversation, allMessages, user]);

  const updateThreadScrollState = React.useCallback(() => {
    const el = messageThreadRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= THREAD_BOTTOM_THRESHOLD_PX;
    isThreadNearBottomRef.current = nearBottom;
    setShowScrollToRecent(!nearBottom);
  }, []);

  const scrollThreadToRecent = React.useCallback((behavior = 'smooth') => {
    const el = messageThreadRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior });
    }
    isThreadNearBottomRef.current = true;
    setShowScrollToRecent(false);
  }, []);

  React.useEffect(() => {
    if (pendingThreadScrollRef.current != null || suppressThreadAutoScrollRef.current) {
      return;
    }
    isThreadNearBottomRef.current = true;
    setShowScrollToRecent(false);
  }, [selectedConversationKey]);

  React.useEffect(() => {
    const pending = pendingConversationRestoreRef.current;
    if (!pending?.itemId || !pending?.otherUserId || !messagesHydrated) return;

    const clearPendingConversationRestore = () => {
      pendingConversationRestoreRef.current = null;
    };

    const targetConversation = conversations.find(
      conv =>
        String(conv.itemId) === String(pending.itemId) &&
        sameUserId(conv.otherUserId, pending.otherUserId)
    );
    if (!targetConversation) {
      if (messagesHydrated && !openConversationRetryRef.current) {
        openConversationRetryRef.current = true;
        setRefreshKey((key) => key + 1);
      }
      return;
    }

    openConversationRetryRef.current = false;

    const unreadIds = targetConversation.messages
      .filter(msg => sameUserId(msg.recipientId, user?.id) && !msg.read)
      .map(msg => msg.id);

    unreadIds.forEach(id => markMessageAsRead(id).catch(() => {}));

    if (unreadIds.length > 0) {
      setAllMessages(prev =>
        prev.map(msg => (unreadIds.includes(msg.id) ? { ...msg, read: true } : msg))
      );
      notifyDashboardNotificationsUpdated();
    }

    setSelectedConversationKey({
      otherUserId: targetConversation.otherUserId,
      itemId: targetConversation.itemId,
    });
    clearPendingConversationRestore();

    if (isConversationReturnActive()) {
      returnRestoreProgressRef.current.modalOpen = true;
      tryCompleteConversationReturn();
    }
  }, [conversations, user, messagesHydrated, allMessages, tryCompleteConversationReturn]);

  // Dialog mount can reset window scroll — re-apply from ref (session may already be cleared).
  React.useLayoutEffect(() => {
    if (!selectedConversationKey || !isConversationReturnActive()) return;
    const pageScrollY = savedReturnPageScrollRef.current;
    if (pageScrollY == null) return;
    applyWindowScrollY(pageScrollY, messagesTabScrollYRef);
  }, [selectedConversationKey]);

  const stats = {
    approvedListings: myItems.filter(i => i.status === 'approved').length,
    pendingApproval: myItems.filter(i => i.status === 'pending').length,
    rejectedItems: myItems.filter(i => i.status === 'rejected').length,
    soldItems: myItems.filter(i => i.status === 'sold').length,
    unreadMessages: receivedMessages.filter(m => !m.read).length,
  };

  const sortedItems = React.useMemo(() => {
    let items = [...myItems];

    items = items.filter(i => {
      if (statusFilter === 'approved') return i.status === 'approved';
      if (statusFilter === 'pending') return i.status === 'pending';
      if (statusFilter === 'sold') return i.status === 'sold';
      if (statusFilter === 'rejected') return i.status === 'rejected';
      return true;
    });

    const dateMs = d => {
      if (d == null) return 0;
      const t = d instanceof Date ? d.getTime() : new Date(d).getTime();
      return Number.isNaN(t) ? 0 : t;
    };

    items.sort((a, b) => {
      let v = 0;
      if (sortField === 'posted') {
        if (statusFilter === 'sold' || statusFilter === 'rejected') {
          v = dateMs(a.updatedAt) - dateMs(b.updatedAt);
        } else {
          v = dateMs(a.createdAt) - dateMs(b.createdAt);
        }
      } else if (sortField === 'category') {
        v = a.category.localeCompare(b.category);
      } else if (sortField === 'item') {
        v = a.title.localeCompare(b.title);
      } else if (sortField === 'price') {
        v = Number(a.price) - Number(b.price);
      }

      return sortOrder === 'asc' ? v : -v;
    });

    return items;
  }, [myItems, sortField, sortOrder, statusFilter]);

  const handleSort = field => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      if (field === 'posted') setSortOrder('desc');
      else setSortOrder('asc');
    }
  };

  React.useEffect(() => {
    return () => {
      const isNavigatingToItem = sessionStorage.getItem('dashboardReturnToListings') === 'true';
      if (!isNavigatingToItem && activeTab !== 'listings') {
        sessionStorage.removeItem('dashboardSortField');
        sessionStorage.removeItem('dashboardSortOrder');
        sessionStorage.removeItem('dashboardStatusFilter');
      }
    };
  }, [activeTab]);

  React.useEffect(() => {
    if (!user) navigate('/login');
  }, [user, navigate]);

  React.useEffect(() => {
    if (canAccessAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [canAccessAdmin, navigate]);

  // Load wishlist listing data whenever buyer mode is active or wishlist changes
  const wishlistIdsKey = wishlistItemIds.join(',');
  React.useEffect(() => {
    const buyerMode = dashboardRole === 'buyer';
    if (!buyerMode) { setWishlistItems([]); return; }
    if (wishlistItemIds.length === 0) { setWishlistItems([]); return; }
    setWishlistItemsLoading(true);
    loadWishlistListings()
      .then(items => {
        const valid = items || [];
        setWishlistItems(valid);
        // Do NOT clear badge here — only clear on explicit wishlist tab/page entry (Fix 10)
      })
      .catch(() => setWishlistItems([]))
      .finally(() => setWishlistItemsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboardRole, wishlistIdsKey]);

  React.useEffect(() => {
    if (!selectedConversation) return;

    const pendingThreadY = pendingThreadScrollRef.current;
    if (pendingThreadY !== null) {
      const finishThreadRestore = () => {
        pendingThreadScrollRef.current = null;
        suppressThreadAutoScrollRef.current = false;
        updateThreadScrollState();
        if (isConversationReturnActive()) {
          returnRestoreProgressRef.current.threadScrollDone = true;
          tryCompleteConversationReturn();
        }
      };

      return retryScrollUntilSettled(
        () => {
          const el = messageThreadRef.current;
          if (el && el.scrollHeight > 0) {
            el.scrollTop = pendingThreadY;
          }
        },
        () => {
          const el = messageThreadRef.current;
          if (!el || el.scrollHeight <= 0) return false;
          return Math.abs(el.scrollTop - pendingThreadY) <= 2;
        },
        { maxAttempts: 12, onComplete: finishThreadRestore }
      );
    }

    if (suppressThreadAutoScrollRef.current) {
      return;
    }

    if (!isThreadNearBottomRef.current) {
      setShowScrollToRecent(true);
      return;
    }

    const frame = requestAnimationFrame(() => {
      scrollThreadToRecent('instant');
    });
    return () => cancelAnimationFrame(frame);
  }, [
    selectedConversation,
    selectedConversationKey,
    openThreadMessages.length,
    scrollThreadToRecent,
    updateThreadScrollState,
    tryCompleteConversationReturn,
  ]);

  // Smarter notifications: if the user has a conversation open, auto-mark any
  // newly-arrived messages in that conversation as read so we don't notify
  // them about a message they are actively looking at.
  React.useEffect(() => {
    if (!selectedConversation || !user) return;

    const unreadIds = openThreadMessages
      .filter(
        (m) =>
          sameUserId(m.recipientId, user.id) &&
          !m.read &&
          !m.isTemp &&
          !markedReadInOpenConvRef.current.has(m.id)
      )
      .map((m) => m.id);

    if (unreadIds.length === 0) return;

    unreadIds.forEach((id) => {
      markedReadInOpenConvRef.current.add(id);
      markMessageAsRead(id).catch(() => {
        markedReadInOpenConvRef.current.delete(id);
      });
    });

    setAllMessages((prev) =>
      prev.map((m) => (unreadIds.includes(m.id) ? { ...m, read: true } : m))
    );
    notifyDashboardNotificationsUpdated();
  }, [openThreadMessages, selectedConversation, user]);

  const handleCloseDialog = (open) => {
    if (open) return;
    setSelectedConversationKey(null);
    setReplyMessage('');
    markedReadInOpenConvRef.current.clear();
    isThreadNearBottomRef.current = true;
    setShowScrollToRecent(false);
    pendingConversationRestoreRef.current = null;
    if (isConversationReturnActive() && !conversationReturnFinalizedRef.current) {
      finalizeConversationReturnRestore();
    } else if (!isConversationReturnActive()) {
      skipRoleToTabSyncRef.current = false;
      clearConversationReturnSession();
      resetConversationBootstrapRefs();
    }
  };

  const handleDashboardRoleChange = React.useCallback(
    (role) => {
      const nextRole = role === 'seller' ? 'seller' : 'buyer';
      skipRoleToTabSyncRef.current = false;
      setDashboardRole(nextRole);
      setActiveTab(nextRole === 'buyer' ? 'messages' : 'listings');

      if (!selectedConversationKey || !user) return;

      const conv = conversations.find(
        (c) =>
          sameUserId(c.otherUserId, selectedConversationKey.otherUserId) &&
          String(c.itemId) === String(selectedConversationKey.itemId)
      );
      const inScope =
        conv &&
        (nextRole === 'buyer'
          ? isBuyerScopeConversation(conv, user.id)
          : isSellerScopeConversation(conv, user.id));

      if (!inScope) {
        setSelectedConversationKey(null);
        setReplyMessage('');
        markedReadInOpenConvRef.current.clear();
        isThreadNearBottomRef.current = true;
        setShowScrollToRecent(false);
        pendingConversationRestoreRef.current = null;
        if (!isConversationReturnActive()) {
          clearConversationReturnSession();
        }
      }
    },
    [conversations, selectedConversationKey, setDashboardRole, user]
  );

  const handleOpenConversation = (conv) => {
    messagesTabScrollYRef.current = window.scrollY;
    isThreadNearBottomRef.current = true;
    setShowScrollToRecent(false);
    const unreadIds = conv.messages
      .filter(m => sameUserId(m.recipientId, user.id) && !m.read)
      .map(m => m.id);
    unreadIds.forEach(id => markMessageAsRead(id).catch(() => {}));
    if (unreadIds.length > 0) {
      setAllMessages(prev =>
        prev.map(m => (unreadIds.includes(m.id) ? { ...m, read: true } : m))
      );
      notifyDashboardNotificationsUpdated();
    }
    markedReadInOpenConvRef.current.clear();
    setSelectedConversationKey({
      otherUserId: conv.otherUserId,
      itemId: conv.itemId,
    });
  };

  const markRejectionsAsSeen = React.useCallback(() => {
    const rejectedIds = myItems.filter(i => i.status === 'rejected').map(i => i.id);
    if (rejectedIds.length === 0) return;
    const merged = writeSeenRejectionIds([...seenRejectionIds, ...rejectedIds]);
    if (merged.length === seenRejectionIds.length) return;
    setSeenRejectionIds(merged);
    notifyDashboardNotificationsUpdated();
  }, [myItems, seenRejectionIds]);

  const markApprovalsAsSeen = React.useCallback(() => {
    const approvedIds = myItems.filter(i => i.status === 'approved').map(i => i.id);
    if (approvedIds.length === 0) return;
    const merged = writeSeenApprovalIds([...seenApprovalIds, ...approvedIds]);
    if (merged.length === seenApprovalIds.length) return;
    setSeenApprovalIds(merged);
    notifyDashboardNotificationsUpdated();
  }, [myItems, seenApprovalIds]);

  const markApprovalIdAsSeen = React.useCallback((listingId) => {
    if (listingId == null) return;
    const merged = writeSeenApprovalIds([...seenApprovalIds, listingId]);
    if (merged.length === seenApprovalIds.length) return;
    setSeenApprovalIds(merged);
    notifyDashboardNotificationsUpdated();
  }, [seenApprovalIds]);

  const markApprovalsAsSeenRef = useRef(markApprovalsAsSeen);
  const markRejectionsAsSeenRef = useRef(markRejectionsAsSeen);
  markApprovalsAsSeenRef.current = markApprovalsAsSeen;
  markRejectionsAsSeenRef.current = markRejectionsAsSeen;

  const rejectedListingCount = myItems.filter((item) => item.status === 'rejected').length;

  // Badges clear on seller dashboard; stat-card messages use separate state (see below).
  React.useEffect(() => {
    if (dashboardRole !== 'seller' || !myListingsHydrated) return;

    const unseenA = myItems.filter((item) =>
      isUnseenApprovedListing(item, seenApprovalIds)
    );
    const unseenR = myItems.filter((item) =>
      isUnseenRejectedListing(item, seenRejectionIds)
    );

    if (unseenA.length > 0) {
      unseenA.forEach((item) => sellerSessionApprovedIdsRef.current.add(String(item.id)));
      setApprovalAlertCount(sellerSessionApprovedIdsRef.current.size);
      setShowApprovalAlertMessage(true);
      markApprovalsAsSeenRef.current();
    }
    const rejected = myItems.filter((item) => item.status === 'rejected');

    if (rejected.length > 0) {
      setShowRejectionAlertMessage(true);
    }
    if (unseenR.length > 0) {
      markRejectionsAsSeenRef.current();
    }
  }, [dashboardRole, myListingsHydrated, myItems, seenApprovalIds, seenRejectionIds]);

  // Approved stat message dismisses when leaving seller mode or the dashboard page.
  React.useEffect(() => {
    if (dashboardRole !== 'seller') {
      sellerSessionApprovedIdsRef.current = new Set();
      setShowApprovalAlertMessage(false);
      setApprovalAlertCount(0);
    }
  }, [dashboardRole]);

  React.useEffect(() => {
    return () => {
      sellerSessionApprovedIdsRef.current = new Set();
      setShowApprovalAlertMessage(false);
      setApprovalAlertCount(0);
    };
  }, []);

  // Rejected stat message stays until every rejected listing is removed (not on buyer toggle).
  React.useEffect(() => {
    if (rejectedListingCount === 0) {
      setShowRejectionAlertMessage(false);
    }
  }, [rejectedListingCount]);

  const handleStatusFilterChange = filter => {
    setStatusFilter(filter);
    sessionStorage.setItem('dashboardStatusFilter', filter);
  };

  const handleWishlistRemoveItem = React.useCallback(async (item) => {
    setWishlistItems(prev => prev.filter(i => i.id !== item.id));
    try {
      await removeFromWishlist(item.id);
    } catch {
      setWishlistItems(prev => [...prev, item]);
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
          } catch {
            toast.error('Failed to restore item');
          }
        },
      },
    });
  }, [removeFromWishlist, addToWishlist]);

  const handleTabChange = value => {
    if (value === 'messages') {
      skipRoleToTabSyncRef.current = false;
    }
    if (value === 'notifications') {
      markRejectionsAsSeen();
      window.dispatchEvent(new CustomEvent('dashboardNotificationsCleared'));
      localStorage.setItem('sfsu-notifications-last-cleared', Date.now().toString());

      if (dashboardRole === 'buyer' && wishlistItemIds.length > 0) {
        setWishlistItemsLoading(true);
        Promise.all(wishlistItemIds.map(id => fetchListingById(id).catch(() => null)))
          .then(items => {
            const valid = items.filter(Boolean);
            setWishlistItems(valid);
            clearWishlistChanges(valid);
          })
          .finally(() => setWishlistItemsLoading(false));
      } else if (dashboardRole === 'buyer') {
        setWishlistItems([]);
        clearWishlistChanges([]);
      }
    }

    if (value === 'wishlist') {
      // Clear notification badge immediately using already-loaded items
      clearWishlistChanges(wishlistItems);
      window.dispatchEvent(new CustomEvent('dashboardNotificationsCleared'));
      if (dashboardRole === 'buyer' && wishlistItemIds.length > 0) {
        setWishlistItemsLoading(true);
        loadWishlistListings()
          .then(items => {
            const valid = items || [];
            setWishlistItems(valid);
          })
          .catch(() => setWishlistItems([]))
          .finally(() => setWishlistItemsLoading(false));
      } else if (dashboardRole === 'buyer') {
        setWishlistItems([]);
      }
    }

    setActiveTab(value);
  };

  const handleDeleteListing = async () => {
    if (!listingToDelete) return;

    try {
      await deleteListing(listingToDelete, user.id);
      toast.success('Listing deleted');
      setListingToDelete(null);
      setRefreshKey(prev => prev + 1);
    } catch (err) {
      toast.error(err.message || 'Failed to delete listing');
    }
  };

  const handleConfirmMarkAsSold = async () => {
    if (listingToMarkSold == null) return;
    const itemId = listingToMarkSold;
    setListingToMarkSold(null);

    try {
      await updateListingStatus(itemId, 'sold');
      toast.success('Item marked as sold');
      setRefreshKey(prev => prev + 1);
    } catch {
      toast.error('Failed to mark as sold');
    }
  };

  const handleConfirmMarkAvailable = async () => {
    if (listingToMarkAvailable == null) return;
    const itemId = listingToMarkAvailable;
    setListingToMarkAvailable(null);

    try {
      await updateListingStatus(itemId, 'approved');
      markApprovalIdAsSeen(itemId);
      toast.success('Item marked as available again');
      setRefreshKey(prev => prev + 1);
    } catch {
      toast.error('Failed to update listing');
    }
  };

  const persistConversationReturnSession = React.useCallback(
    ({ itemId, otherUserId, otherUserName, threadScrollTop, messagesTabScrollY }) => {
      const pageScrollY = messagesTabScrollY ?? messagesTabScrollYRef.current ?? window.scrollY;
      messagesTabScrollYRef.current = pageScrollY;
      persistConversationReturnSnapshot({
        itemId,
        otherUserId,
        otherUserName,
        dashboardRole,
        messagesTabScrollY: pageScrollY,
        threadScrollTop: threadScrollTop ?? 0,
      });
    },
    [dashboardRole]
  );

  const persistMyListingsReturnSession = React.useCallback(() => {
    sessionStorage.removeItem(CONVERSATION_RETURN_KEYS.itemId);
    sessionStorage.removeItem(CONVERSATION_RETURN_KEYS.otherUserId);
    sessionStorage.removeItem(CONVERSATION_RETURN_KEYS.otherUserName);
    sessionStorage.removeItem(CONVERSATION_RETURN_KEYS.threadScroll);
    sessionStorage.removeItem(CONVERSATION_RETURN_KEYS.active);
    sessionStorage.setItem('dashboardScrollPosition', window.scrollY.toString());
    sessionStorage.setItem('dashboardSortField', sortField);
    sessionStorage.setItem('dashboardSortOrder', sortOrder);
    sessionStorage.setItem('dashboardStatusFilter', statusFilter);
    sessionStorage.setItem('dashboardReturnToListings', 'true');
    sessionStorage.setItem(CONVERSATION_RETURN_KEYS.role, dashboardRole);
  }, [sortField, sortOrder, statusFilter, dashboardRole]);

  const openListingFromDashboard = React.useCallback(
    itemId => {
      persistMyListingsReturnSession();
      navigate(`/item/${itemId}`, { state: { fromMyListings: true } });
    },
    [persistMyListingsReturnSession, navigate]
  );

  const handleSendMessage = async () => {
    if (!selectedConversation || !replyMessage.trim() || !user) return;

    const content = replyMessage.trim();
    const tempId = `temp-${Date.now()}`;

    const tempMessage = {
      id: tempId,
      senderId: user.id,
      recipientId: selectedConversation.otherUserId,
      itemId: selectedConversation.itemId,
      content,
      createdAt: new Date(),
      read: false,
      senderName: user.name || 'You',
      recipientName: selectedConversation.otherUserName,
      itemTitle: selectedConversation.itemTitle,
      listingSellerId: selectedConversation.listingSellerId,
      isTemp: true,
    };

    setReplyMessage('');
    setAllMessages(prev => [...prev, tempMessage]);

    try {
      const isAdminConv = selectedConversation.otherUserRole === 'admin';
      const savedMessage = isAdminConv
        ? await sendSupportMessage({ senderId: user.id, content })
        : await sendMessage({
            senderId: user.id,
            recipientId: selectedConversation.otherUserId,
            listingId: selectedConversation.itemId,
            content,
          });

      const normalizedMessage = {
        ...savedMessage,
        createdAt: new Date(savedMessage.createdAt),
      };

      setAllMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        const alreadyExists = withoutTemp.some((m) => m.id === normalizedMessage.id);
        if (alreadyExists) {
          return withoutTemp.map((m) =>
            m.id === normalizedMessage.id ? normalizedMessage : m
          );
        }
        return [...withoutTemp, normalizedMessage];
      });

      toast.success('Message sent');
    } catch {
      setAllMessages(prev => prev.filter(m => m.id !== tempId));
      setReplyMessage(content);
      toast.error('Failed to send message');
    }
  };

  const applyDeletedMessage = (deletedMessage) => {
    const normalizedMessage = {
      ...deletedMessage,
      createdAt: new Date(deletedMessage.createdAt),
    };

    setAllMessages((previousMessages) =>
      previousMessages.map((existingMessage) =>
        existingMessage.id === normalizedMessage.id ? normalizedMessage : existingMessage
      )
    );
  };

  const handleConfirmDeleteMessage = async () => {
    if (messageToDelete == null || !user?.id) return;
    const id = messageToDelete;
    setMessageToDelete(null);
    try {
      const deletedMessage = await deleteMessage(id, user.id);
      applyDeletedMessage(deletedMessage);
    } catch {
      toast.error('Failed to delete message');
    }
  };

  const handleListingActionSelect = (item, action) => {
    setListingActionSelections(prev => ({ ...prev, [item.id]: action }));

    if (action === 'view') {
      openListingFromDashboard(item.id);
    } else if (action === 'edit') {
      persistMyListingsReturnSession();
      navigate(`/edit-item/${item.id}`, { state: { fromDashboardListings: true } });
    } else if (action === 'markSold') {
      setListingToMarkSold(item.id);
    } else if (action === 'markAvailable') {
      setListingToMarkAvailable(item.id);
    } else if (action === 'delete') {
      setListingToDelete(item.id);
    }

    setTimeout(() => {
      setListingActionSelections(prev => ({ ...prev, [item.id]: '' }));
    }, 0);
  };

  if (!user) return null;

  const isBuyer = dashboardRole === 'buyer';

  const unseenRejections = myItems.filter((item) =>
    isUnseenRejectedListing(item, seenRejectionIds)
  );
  const unseenApprovals = myItems.filter((item) =>
    isUnseenApprovedListing(item, seenApprovalIds)
  );

  const buyerMessagesNotificationCount = countBuyerModeMessageNotifications(
    allMessages,
    user?.id
  );
  const sellerMessagesNotificationCount = countSellerModeMessageNotifications(
    allMessages,
    user?.id
  );
  // Toggle badges: sum of every notification type across that mode's tabs
  const buyerAlertCount = countBuyerModeNotifications(allMessages, user?.id);
  const sellerAlertCount = countSellerModeNotifications(
    allMessages,
    user?.id,
    unseenRejections,
    unseenApprovals
  );

  const modeConversations = conversations.filter((conv) =>
    isBuyer
      ? isBuyerScopeConversation(conv, user?.id)
      : isSellerScopeConversation(conv, user?.id)
  );

  const activeModeMessagesNotificationCount = isBuyer
    ? buyerMessagesNotificationCount
    : sellerMessagesNotificationCount;

  const showApprovedListingMessage = showApprovalAlertMessage && !isBuyer;
  const showRejectedListingMessage =
    showRejectionAlertMessage && stats.rejectedItems > 0;

  return (
    <div className="min-h-screen">
      {/* Page header banner */}
      <div className="bg-gradient-to-r from-[#442C8B] to-[#2E1D6A] text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <div className="flex flex-wrap items-center gap-4 mb-1">
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <div className="flex items-stretch bg-white/10 rounded-lg p-0.5 backdrop-blur-sm">
              <button
                className={`relative flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ${dashboardRole === 'buyer' ? 'bg-white shadow text-[#442C8B] font-semibold' : 'text-white/70 hover:text-white'}`}
                onClick={() => handleDashboardRoleChange('buyer')}
              >
                <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                Buyer
                {buyerAlertCount > 0 && (
                  <Badge className={dashboardToggleAlertBadgeClassName()}>
                    {formatAlertCount(buyerAlertCount)}
                  </Badge>
                )}
              </button>
              <button
                className={`relative flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ${dashboardRole === 'seller' ? 'bg-white shadow text-[#442C8B] font-semibold' : 'text-white/70 hover:text-white'}`}
                onClick={() => handleDashboardRoleChange('seller')}
              >
                <Store className="h-3.5 w-3.5 shrink-0" />
                Seller
                {sellerAlertCount > 0 && (
                  <Badge className={dashboardToggleAlertBadgeClassName()}>
                    {formatAlertCount(sellerAlertCount)}
                  </Badge>
                )}
              </button>
            </div>
          </div>
          <p className="text-[#B1A5D0] text-sm">
            {isBuyer ? 'Your messages and activity' : 'Manage your listings and messages'}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isBuyer ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            {/* Conversations */}
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { skipRoleToTabSyncRef.current = false; setActiveTab('messages'); }}>
              <CardContent className="p-6">
                <div className={DASHBOARD_STAT_ROW_CLASS}>
                  <div className={DASHBOARD_STAT_METRICS_CLASS}>
                    <p className="text-sm text-gray-600">Conversations</p>
                    <p className={DASHBOARD_STAT_VALUE_CLASS}>{modeConversations.length}</p>
                    {buyerMessagesNotificationCount > 0 && (
                      <p className="text-xs text-red-600 font-medium mt-0.5">{buyerMessagesNotificationCount} unread</p>
                    )}
                  </div>
                  <div className="relative shrink-0">
                    <MessageCircle className="h-8 w-8 text-[#442C8B]" />
                    {buyerMessagesNotificationCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                        {buyerMessagesNotificationCount > 99 ? '99+' : buyerMessagesNotificationCount}
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
            {/* Wishlist */}
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleTabChange('wishlist')}>
              <CardContent className="p-6">
                <div className={DASHBOARD_STAT_ROW_CLASS}>
                  <div className={DASHBOARD_STAT_METRICS_CLASS}>
                    <p className="text-sm text-gray-600">Wishlist</p>
                    <p className={DASHBOARD_STAT_VALUE_CLASS}>{wishlistItemIds.length}</p>
                  </div>
                  <div className="relative shrink-0">
                    <Heart className="h-8 w-8 text-[#442C8B]" />
                    {wishlistNotificationCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                        {wishlistNotificationCount > 99 ? '99+' : wishlistNotificationCount}
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[repeat(5,minmax(9rem,1fr))] gap-4 mb-8">
            <Card className="cursor-pointer overflow-visible hover:shadow-md transition-shadow" onClick={() => handleTabChange('messages')}>
              <CardContent className="p-6">
                <div className={DASHBOARD_STAT_ROW_CLASS}>
                  <div className={DASHBOARD_STAT_METRICS_CLASS}>
                    <p className="text-sm text-gray-600">Conversations</p>
                    <p className={DASHBOARD_STAT_VALUE_CLASS}>{modeConversations.length}</p>
                  </div>
                  <div className="relative shrink-0">
                    <MessageCircle className="h-8 w-8 text-[#442C8B]" />
                    {sellerMessagesNotificationCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                        {sellerMessagesNotificationCount > 99 ? '99+' : sellerMessagesNotificationCount}
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card
              className={`cursor-pointer overflow-visible hover:shadow-md transition-shadow border ${showApprovedListingMessage ? 'border-green-200 bg-green-50' : ''}`}
              onClick={() => {
                setActiveTab('listings');
                handleStatusFilterChange('approved');
              }}
            >
              <CardContent className="p-6">
                <div className={`${DASHBOARD_STAT_ROW_CLASS} items-center`}>
                  <div className={`${DASHBOARD_STAT_METRICS_CLASS} min-w-0 flex-1`}>
                    <p className={`text-sm ${showApprovedListingMessage ? 'text-green-800 font-medium' : 'text-gray-600'}`}>Approved Listings</p>
                    <p className={`${DASHBOARD_STAT_VALUE_CLASS} ${showApprovedListingMessage ? 'text-green-900' : ''}`}>{stats.approvedListings}</p>
                    {showApprovedListingMessage && (
                      <p className="text-sm text-green-700 mt-2 leading-snug">
                        {approvalAlertCount === 1
                          ? 'A listing was approved and is now live.'
                          : `${approvalAlertCount} listings were approved and are now live.`}
                      </p>
                    )}
                  </div>
                  <CheckCircle className="h-8 w-8 shrink-0 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card className="cursor-pointer overflow-visible hover:shadow-md transition-shadow" onClick={() => { setActiveTab('listings'); setStatusFilter('pending'); sessionStorage.setItem('dashboardStatusFilter', 'pending'); }}>
              <CardContent className="p-6">
                <div className={DASHBOARD_STAT_ROW_CLASS}>
                  <div className={DASHBOARD_STAT_METRICS_CLASS}>
                    <p className="text-sm text-gray-600">Pending Approval</p>
                    <p className={DASHBOARD_STAT_VALUE_CLASS}>{stats.pendingApproval}</p>
                  </div>
                  <Clock className="h-8 w-8 shrink-0 text-yellow-600" />
                </div>
              </CardContent>
            </Card>
            <Card
              className={`cursor-pointer overflow-visible hover:shadow-md transition-shadow border ${showRejectedListingMessage ? 'border-red-200 bg-red-50' : ''}`}
              onClick={() => {
                setActiveTab('listings');
                handleStatusFilterChange('rejected');
              }}
            >
              <CardContent className="p-6">
                <div className={`${DASHBOARD_STAT_ROW_CLASS} items-center`}>
                  <div className={`${DASHBOARD_STAT_METRICS_CLASS} min-w-0 flex-1`}>
                    <p className={`text-sm ${showRejectedListingMessage ? 'text-red-800 font-medium' : 'text-gray-600'}`}>Rejected Listings</p>
                    <p className={`${DASHBOARD_STAT_VALUE_CLASS} ${showRejectedListingMessage ? 'text-red-900' : ''}`}>{stats.rejectedItems}</p>
                    {showRejectedListingMessage && (
                      <p className="text-sm text-red-700 mt-2 leading-snug">
                        {stats.rejectedItems === 1
                          ? 'A listing was rejected.'
                          : `${stats.rejectedItems} listings were rejected. Click to view reasons.`}
                      </p>
                    )}
                  </div>
                  <AlertTriangle className="h-8 w-8 shrink-0 text-red-600" />
                </div>
              </CardContent>
            </Card>
            <Card className="cursor-pointer overflow-visible hover:shadow-md transition-shadow" onClick={() => { setActiveTab('listings'); setStatusFilter('sold'); sessionStorage.setItem('dashboardStatusFilter', 'sold'); }}>
              <CardContent className="p-6">
                <div className={DASHBOARD_STAT_ROW_CLASS}>
                  <div className={DASHBOARD_STAT_METRICS_CLASS}>
                    <p className="text-sm text-gray-600">Sold Items</p>
                    <p className={DASHBOARD_STAT_VALUE_CLASS}>{stats.soldItems}</p>
                  </div>
                  <Package className="h-8 w-8 shrink-0 text-blue-600" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
          <TabsList>
            {!isBuyer && (
              <TabsTrigger value="listings">My Listings</TabsTrigger>
            )}
            <TabsTrigger value="messages">
              Messages
              {activeModeMessagesNotificationCount > 0 && (
                <Badge className={`ml-2 ${dashboardToggleAlertBadgeClassName()}`}>
                  {formatAlertCount(activeModeMessagesNotificationCount)}
                </Badge>
              )}
            </TabsTrigger>
            {isBuyer && (
              <TabsTrigger value="wishlist" className="flex items-center gap-1.5">
                <Heart className="h-4 w-4" />
                Wishlist
                {wishlistNotificationCount > 0 && (
                  <Badge className="ml-1 bg-red-600 px-1.5 py-0 text-[10px] min-w-[18px] h-[18px] flex items-center justify-center rounded-full">
                    {wishlistNotificationCount > 99 ? '99+' : wishlistNotificationCount}
                  </Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>

          {!isBuyer && (
            <TabsContent value="listings">
              <Card>
                <CardHeader><CardTitle>My Listings</CardTitle><CardDescription>Manage your posted items</CardDescription></CardHeader>
                <CardContent>
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {['all', 'approved', 'pending', 'rejected', 'sold'].map(f => (
                      <Button key={f} variant={statusFilter === f ? 'default' : 'outline'} size="sm" onClick={() => handleStatusFilterChange(f)} className="flex items-center gap-1.5">
                        {f === 'approved' && <CheckCircle className="h-3.5 w-3.5" />}
                        {f === 'pending' && <Clock className="h-3.5 w-3.5" />}
                        {f === 'rejected' && <AlertTriangle className="h-3.5 w-3.5" />}
                        {f === 'sold' && <Package className="h-3.5 w-3.5" />}
                        {f === 'all' ? 'All' : f === 'approved' ? 'Approved' : f === 'pending' ? 'Pending Approval' : f === 'rejected' ? 'Rejected' : 'Sold'}
                      </Button>
                    ))}
                  </div>

                  {sortedItems.length > 0 ? (
                    <div className={LISTING_TABLE_CONTAINER_CLASS}>
                      <Table className={LISTING_TABLE_CLASS}>
                        <TableHeader className={LISTING_TABLE_HEADER_CLASS}>
                          <TableRow>
                            <TableHead
                              className={`${LISTING_TABLE_HEAD_BASE_CLASS} w-[30%] cursor-pointer hover:bg-gray-100/70`}
                              onClick={() => handleSort('item')}
                            >
                              Item {sortField === 'item' && (sortOrder === 'asc' ? '↑' : '↓')}
                            </TableHead>
                            <TableHead
                              className={`${LISTING_TABLE_HEAD_BASE_CLASS} w-[9%] cursor-pointer hover:bg-gray-100/70`}
                              onClick={() => handleSort('price')}
                            >
                              Price {sortField === 'price' && (sortOrder === 'asc' ? '↑' : '↓')}
                            </TableHead>
                            <TableHead
                              className={`${LISTING_TABLE_HEAD_BASE_CLASS} w-[13%] cursor-pointer hover:bg-gray-100/70`}
                              onClick={() => handleSort('category')}
                            >
                              Category {sortField === 'category' && (sortOrder === 'asc' ? '↑' : '↓')}
                            </TableHead>
                            <TableHead className={`${LISTING_TABLE_HEAD_BASE_CLASS} w-[17%]`}>Status</TableHead>
                            <TableHead
                              className={`${LISTING_TABLE_HEAD_BASE_CLASS} w-[10%] cursor-pointer hover:bg-gray-100/70`}
                              onClick={() => handleSort('posted')}
                            >
                              {statusFilter === 'sold'
                                ? <>Date Sold {sortField === 'posted' && (sortOrder === 'asc' ? '↑' : '↓')}</>
                                : statusFilter === 'rejected'
                                  ? <>Date Rejected {sortField === 'posted' && (sortOrder === 'asc' ? '↑' : '↓')}</>
                                  : <>Posted {sortField === 'posted' && (sortOrder === 'asc' ? '↑' : '↓')}</>}
                            </TableHead>
                            <TableHead className={`${LISTING_TABLE_HEAD_BASE_CLASS} w-[21%] min-w-[11rem] text-right`}>
                              Actions
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {sortedItems.map(item => (
                            <TableRow
                              key={item.id}
                              className="cursor-pointer"
                              onClick={() => openListingFromDashboard(item.id)}
                            >
                              <TableCell className={`${LISTING_TABLE_CELL_BASE_CLASS} break-words [overflow-wrap:anywhere]`}>
                                <div className="flex items-start gap-3 min-w-0 max-w-full">
                                  <img src={item.images[0]} alt={item.title} className="w-12 h-12 shrink-0 object-cover rounded mt-0.5" />
                                  <div className="min-w-0 flex-1 overflow-hidden">
                                    <div className="font-medium break-words [overflow-wrap:anywhere]">{item.title}</div>
                                    <div className="text-sm text-gray-500 break-words [overflow-wrap:anywhere]">{item.location}</div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className={`${LISTING_TABLE_CELL_BASE_CLASS} whitespace-nowrap font-semibold tabular-nums`}>{formatUsdPrice(item.price)}</TableCell>
                              <TableCell className={`${LISTING_TABLE_CELL_BASE_CLASS} break-words [overflow-wrap:anywhere]`}>
                                <Badge
                                  variant="secondary"
                                  className="inline-flex max-w-full min-w-0 shrink whitespace-normal break-words [overflow-wrap:anywhere] h-auto min-h-7 items-start justify-start overflow-hidden py-1 text-left leading-snug"
                                >
                                  {item.category}
                                </Badge>
                              </TableCell>
                              <TableCell className={`${LISTING_TABLE_CELL_BASE_CLASS} break-words [overflow-wrap:anywhere]`}>
                                <div className="max-w-full space-y-1">
                                  {item.status === 'approved' && (
                                    <Badge className="max-w-full whitespace-nowrap bg-green-600">
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      Approved
                                    </Badge>
                                  )}
                                  {item.status === 'pending' && (
                                    <Badge className="max-w-full whitespace-nowrap bg-yellow-600">
                                      <Clock className="h-3 w-3 mr-1" />
                                      Pending Approval
                                    </Badge>
                                  )}
                                  {item.status === 'sold' && (
                                    <Badge className="max-w-full whitespace-nowrap bg-gray-600">
                                      <Package className="h-3 w-3 mr-1" />
                                      Sold
                                    </Badge>
                                  )}
                                  {item.status === 'rejected' && (
                                    <>
                                      <Badge variant="destructive" className="max-w-full whitespace-nowrap">
                                        <XCircle className="h-3 w-3 mr-1" />
                                        Rejected
                                      </Badge>
                                      {item.rejectionReasons && item.rejectionReasons.length > 0 && (
                                        <div className="text-xs leading-snug text-red-600 break-words [overflow-wrap:anywhere]">
                                          {item.rejectionReasons.join(', ')}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className={`${LISTING_TABLE_CELL_BASE_CLASS} break-words`}>
                                {statusFilter === 'sold'
                                  ? (item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '—')
                                  : statusFilter === 'rejected'
                                    ? (item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '—')
                                    : (item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—')}
                              </TableCell>
                              <TableCell
                                className={`${LISTING_TABLE_CELL_BASE_CLASS} cursor-default text-right`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex justify-end items-center gap-1.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="View"
                                    aria-label="View listing"
                                    onClick={() => handleListingActionSelect(item, 'view')}
                                    className="text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                                  >
                                    <Eye />
                                  </Button>
                                  {(item.status === 'approved' || item.status === 'rejected') && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      title="Edit"
                                      aria-label="Edit listing"
                                      onClick={() => handleListingActionSelect(item, 'edit')}
                                      className="text-yellow-600 hover:bg-yellow-50 hover:text-yellow-700"
                                    >
                                      <Edit />
                                    </Button>
                                  )}
                                  {item.status === 'approved' && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      title="Mark Sold"
                                      aria-label="Mark as sold"
                                      onClick={() => handleListingActionSelect(item, 'markSold')}
                                      className="text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                                    >
                                      <Package />
                                    </Button>
                                  )}
                                  {item.status === 'sold' && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      title="Mark Available"
                                      aria-label="Mark available again"
                                      onClick={() => handleListingActionSelect(item, 'markAvailable')}
                                      className="text-purple-600 hover:bg-purple-50 hover:text-purple-700"
                                    >
                                      <ArchiveRestore />
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Delete"
                                    aria-label="Delete listing"
                                    onClick={() => handleListingActionSelect(item, 'delete')}
                                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="text-center py-12"><Package className="h-12 w-12 text-gray-400 mx-auto mb-4" /><h3 className="text-lg font-semibold text-gray-900 mb-2">No listings yet</h3><p className="text-gray-600 mb-4">Start selling by posting your first item</p><Link to="/post-item"><Button>Post an Item</Button></Link></div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          <TabsContent value="messages">
            <Card>
              <CardHeader>
                <CardTitle>Messages</CardTitle>
                <CardDescription>
                  {isBuyer
                    ? 'Conversations with sellers about items you are interested in'
                    : 'Messages from buyers about your listings'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {modeConversations.length > 0 ? (
                  <div className="space-y-2">
                    {modeConversations.map(conv => (
                      <div
                        key={`${conv.otherUserId}-${conv.itemId}`}
                        role="button"
                        tabIndex={0}
                        className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                          conv.unreadCount > 0
                            ? 'bg-purple-50 border-purple-200 hover:bg-purple-100/60'
                            : 'bg-white hover:bg-gray-50'
                        }`}
                        onClick={() => handleOpenConversation(conv)}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') return;
                          event.preventDefault();
                          handleOpenConversation(conv);
                        }}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">{conv.unreadCount > 0 ? <Mail className="h-4 w-4 text-purple-600" /> : <MailOpen className="h-4 w-4 text-gray-400" />}<span className={`font-semibold ${conv.unreadCount > 0 ? 'text-gray-900' : 'text-gray-700'}`}>{conv.otherUserName}</span>{conv.unreadCount > 0 && <Badge className="bg-red-600 text-white font-semibold">Unread ({conv.unreadCount})</Badge>}<Badge variant="outline" className="ml-auto">{conv.messages.length} {conv.messages.length === 1 ? 'message' : 'messages'}</Badge></div>
                            <div className="text-sm text-gray-600 mb-2">Re: {conv.itemTitle}</div>
                            <p className="text-sm text-gray-700 line-clamp-2"><span className="font-medium">{sameUserId(conv.lastMessage.senderId, user.id) ? 'You: ' : ''}</span>{getMessageDisplayText(conv.lastMessage, user.id)}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-2">
                            <span className="text-xs text-gray-500 whitespace-nowrap">
                              {conv.lastMessage.createdAt
                                ? new Date(conv.lastMessage.createdAt).toLocaleDateString()
                                : '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12"><MessageCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" /><h3 className="text-lg font-semibold text-gray-900 mb-2">No messages yet</h3><p className="text-gray-600">{isBuyer ? 'Contact a seller from a listing to start a conversation' : 'When buyers message you about your listings, they will appear here'}</p></div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {isBuyer && (
            <TabsContent value="wishlist">
              <Card>
                <CardHeader>
                  <CardTitle>Wishlist</CardTitle>
                  <CardDescription>Items you've saved</CardDescription>
                </CardHeader>
                <CardContent>
                  {wishlistItemsLoading ? (
                    <div className="py-12 text-center text-gray-500">Loading your wishlist...</div>
                  ) : wishlistItemIds.length === 0 ? (
                    <div className="py-12 text-center">
                      <Heart className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">Your wishlist is empty</h3>
                      <p className="text-gray-500 text-sm">Tap the heart on any listing to save it here.</p>
                    </div>
                  ) : (() => {
                    const priceDisplay = getWishlistPriceDisplay(wishlistItems);
                    const priceDropItems = wishlistItems.filter(item => priceDisplay[item.id]);
                    const availableItems = wishlistItems.filter(item => item.status === 'approved');
                    const pendingItems = wishlistItems.filter(item => item.status === 'pending');
                    const unavailableItems = wishlistItems.filter(item => item.status !== 'approved' && item.status !== 'pending');
                    return (
                      <div className="space-y-6">
                        {priceDropItems.length > 0 && (
                          <div>
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                              <TrendingDown className="h-4 w-4 text-green-600" />
                              Price Drops ({priceDropItems.length})
                            </h3>
                            <div className="space-y-2">
                              {priceDropItems.map(item => (
                                <div key={item.id} className="group flex items-center gap-2 rounded-lg border border-green-100 bg-green-50 px-4 py-3 hover:bg-green-100 transition-colors">
                                  <button onClick={() => { sessionStorage.setItem('fromDashboardWishlist', 'true'); navigate(`/item/${item.id}`); }} className="flex-1 flex items-center justify-between text-left min-w-0">
                                    <span className="font-medium text-gray-900 text-sm truncate mr-4">{item.title}</span>
                                    <span className="shrink-0 flex items-center gap-2 text-sm">
                                      <span className="text-gray-400 line-through">{formatUsdPrice(priceDisplay[item.id]?.oldPrice)}</span>
                                      <span className="font-bold text-green-700">{formatUsdPrice(item.price)}</span>
                                    </span>
                                  </button>
                                  <button type="button" onClick={() => handleWishlistRemoveItem(item)} className="shrink-0 text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all" aria-label="Remove from wishlist"><Trash2 className="h-4 w-4" /></button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {availableItems.length > 0 && (
                          <div>
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                              <CheckCircle className="h-4 w-4 text-green-600" />
                              Available ({availableItems.length})
                            </h3>
                            <div className="space-y-2">
                              {availableItems.map(item => (
                                <div key={item.id} className="group flex items-center gap-2 rounded-lg border border-gray-100 px-4 py-3 hover:bg-gray-50 transition-colors">
                                  <button onClick={() => { sessionStorage.setItem('fromDashboardWishlist', 'true'); navigate(`/item/${item.id}`); }} className="flex-1 flex items-center justify-between text-left min-w-0">
                                    <span className="font-medium text-gray-900 text-sm truncate mr-4">{item.title}</span>
                                    <span className="shrink-0 font-semibold text-sm text-[#442C8B]">{formatUsdPrice(item.price)}</span>
                                  </button>
                                  <button type="button" onClick={() => handleWishlistRemoveItem(item)} className="shrink-0 text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all" aria-label="Remove from wishlist"><Trash2 className="h-4 w-4" /></button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {pendingItems.length > 0 && (
                          <div>
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                              <Clock className="h-4 w-4 text-amber-500" />
                              Awaiting Reapproval ({pendingItems.length})
                            </h3>
                            <div className="space-y-2">
                              {pendingItems.map(item => (
                                <div key={item.id} className="group flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50/60 px-4 py-3">
                                  <span className="flex-1 font-medium text-gray-700 text-sm truncate mr-4">{item.title}</span>
                                  <span className="shrink-0 text-xs text-amber-600 font-medium whitespace-nowrap">Pending reapproval</span>
                                  <button type="button" onClick={() => handleWishlistRemoveItem(item)} className="shrink-0 text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all ml-2" aria-label="Remove from wishlist"><Trash2 className="h-4 w-4" /></button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {unavailableItems.length > 0 && (
                          <div>
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                              <XCircle className="h-4 w-4 text-gray-400" />
                              No Longer Available ({unavailableItems.length})
                            </h3>
                            <div className="space-y-2">
                              {unavailableItems.map(item => (
                                <div
                                  key={item.id}
                                  className="group flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50 px-4 py-3"
                                >
                                  <span className="flex-1 font-medium text-gray-500 text-sm truncate mr-4 line-through">{item.title}</span>
                                  <span className="shrink-0 text-sm text-gray-400 line-through">{formatUsdPrice(item.price)}</span>
                                  <button type="button" onClick={() => handleWishlistRemoveItem(item)} className="shrink-0 text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all ml-2" aria-label="Remove from wishlist"><Trash2 className="h-4 w-4" /></button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            </TabsContent>
          )}

        </Tabs>

        <AlertDialog
          open={listingToMarkSold != null}
          onOpenChange={(open) => {
            if (!open) setListingToMarkSold(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Mark listing as sold?</AlertDialogTitle>
              <AlertDialogDescription>
                This hides your listing from active shoppers. You can mark it available again later.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmMarkAsSold}
                className="bg-orange-600 hover:bg-orange-700"
              >
                Mark sold
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={listingToMarkAvailable != null}
          onOpenChange={(open) => {
            if (!open) setListingToMarkAvailable(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Mark listing as available?</AlertDialogTitle>
              <AlertDialogDescription>
                This will show your listing in the marketplace again for buyers to see.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmMarkAvailable}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Mark available
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={!!listingToDelete}
          onOpenChange={(open) => {
            if (!open) setListingToDelete(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this listing?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the listing and all its messages. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteListing} className="bg-red-600 hover:bg-red-700">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={messageToDelete != null} onOpenChange={(open) => { if (!open) setMessageToDelete(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this message?</AlertDialogTitle>
              <AlertDialogDescription>Others will see that you removed it.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDeleteMessage} className="bg-red-600 hover:bg-red-700">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog
          open={Boolean(selectedConversationKey)}
          onOpenChange={(open) => handleCloseDialog(open)}
        >
          <DialogContent className="max-w-3xl h-[600px] flex flex-col p-0 overflow-hidden">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle>
                {selectedConversation?.otherUserRole === 'admin' ? (
                  <>
                    {selectedConversation.otherUserName}
                    {(() => {
                      const firstUserMsg = selectedConversation?.messages?.find(m => !sameUserId(m.senderId, user?.id));
                      const src = firstUserMsg ? parseMessageSource(firstUserMsg.content).label : null;
                      return src ? <span className="text-sm font-normal text-gray-500 ml-1">({src})</span> : null;
                    })()}
                  </>
                ) : (
                  <>Conversation with {selectedConversation?.otherUserName}</>
                )}
              </DialogTitle>
              <DialogDescription>
                {selectedConversation?.otherUserRole === 'admin'
                  ? 'Support conversation with SwampMeet admin'
                  : `Re: ${selectedConversation?.itemTitle}`}
              </DialogDescription>
            </DialogHeader>
            {selectedConversation && (
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className="relative flex-1 overflow-hidden">
                <div
                  className="h-full overflow-y-auto p-4 bg-gray-50 space-y-3"
                  ref={messageThreadRef}
                  onScroll={updateThreadScrollState}
                >
                  {openThreadMessages.map(msg => {
                    const isMe = sameUserId(msg.senderId, user.id);
                    const rawText = getMessageDisplayText(msg, user.id);
                    const displayText = msg.isDeleted ? rawText : parseMessageSource(rawText).body;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                        <div className={`max-w-[70%] rounded-lg p-3 ${isMe ? 'bg-purple-600 text-white' : 'bg-white border border-gray-200'} ${msg.isDeleted ? 'opacity-80' : ''} relative`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`text-xs font-semibold ${isMe ? 'text-purple-100' : 'text-gray-900'}`}>
                              {isMe ? 'You' : msg.senderName}
                            </span>
                            <span className={`text-xs ${isMe ? 'text-purple-200' : 'text-gray-500'}`}>
                              {msg.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className={`text-sm whitespace-pre-line ${msg.isDeleted ? `italic ${isMe ? 'text-purple-100' : 'text-gray-500'}` : isMe ? 'text-white' : 'text-gray-700'}`}>
                            {displayText}
                          </p>
                          {isMe && !msg.isDeleted && !msg.isTemp && (
                            <button
                              type="button"
                              title="Delete message"
                              aria-label="Delete this message"
                              onClick={() => setMessageToDelete(msg.id)}
                              className="absolute -top-2 -right-2 hidden group-hover:flex items-center justify-center h-6 w-6 rounded-full bg-white text-red-600 shadow-md hover:bg-red-50 border border-gray-200"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} aria-hidden />
                </div>
                {showScrollToRecent && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 shadow-md"
                    onClick={() => scrollThreadToRecent('smooth')}
                  >
                    <ChevronDown className="h-4 w-4 mr-1" aria-hidden />
                    Recent messages
                  </Button>
                )}
                </div>
                <div className="border-t p-6 bg-white space-y-3">
                  <Label htmlFor="replyMessage">Reply</Label>
                  <Textarea
                    id="replyMessage"
                    value={replyMessage}
                    onChange={e => setReplyMessage(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Type your message... (Enter to send, Shift+Enter for new line)"
                    rows={3}
                    className="resize-none"
                  />
                  <div className="flex gap-2">
                    {selectedConversation.otherUserRole !== 'admin' && (
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={async () => {
                          const itemId = selectedConversation.itemId;
                          if (!isValidListingId(itemId)) {
                            toast.error('Item not found or has been removed');
                            return;
                          }
                          try {
                            await fetchListingById(itemId);
                          } catch {
                            toast.error('Item not found or has been removed');
                            return;
                          }
                          persistConversationReturnSession({
                            itemId,
                            otherUserId: selectedConversation.otherUserId,
                            otherUserName: selectedConversation.otherUserName,
                            threadScrollTop: messageThreadRef.current?.scrollTop ?? 0,
                            messagesTabScrollY: messagesTabScrollYRef.current,
                          });
                          navigate(`/item/${itemId}`, { state: { fromConversation: true } });
                        }}
                      >
                        View Item
                      </Button>
                    )}
                    <Button className="flex-1" onClick={handleSendMessage} disabled={!replyMessage.trim()}>
                      <Send className="h-4 w-4 mr-2" />
                      Send Message
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

      </div>
    </div>
  );
}
