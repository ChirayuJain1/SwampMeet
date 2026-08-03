import { sameUserId } from './messageDisplay';

export const SEEN_REJECTIONS_STORAGE_KEY = 'sfsu-seen-rejection-ids';
export const SEEN_APPROVALS_STORAGE_KEY = 'sfsu-seen-approval-ids';
export const DASHBOARD_NOTIFICATIONS_UPDATED_EVENT = 'dashboardNotificationsUpdated';

/** Last known status per listing — used to detect approve/reject transitions from live updates. */
const listingStatusSnapshot = new Map();

export function normalizeSeenIds(ids) {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.filter((id) => id != null).map((id) => String(id)))];
}

export function readSeenRejectionIds() {
  try {
    return normalizeSeenIds(JSON.parse(localStorage.getItem(SEEN_REJECTIONS_STORAGE_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function readSeenApprovalIds() {
  try {
    return normalizeSeenIds(JSON.parse(localStorage.getItem(SEEN_APPROVALS_STORAGE_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function writeSeenRejectionIds(ids) {
  const normalized = normalizeSeenIds(ids);
  localStorage.setItem(SEEN_REJECTIONS_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function writeSeenApprovalIds(ids) {
  const normalized = normalizeSeenIds(ids);
  localStorage.setItem(SEEN_APPROVALS_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function removeSeenApprovalId(listingId) {
  const current = readSeenApprovalIds();
  const next = current.filter((seenId) => !sameUserId(seenId, listingId));
  if (next.length === current.length) return false;
  writeSeenApprovalIds(next);
  return true;
}

export function removeSeenRejectionId(listingId) {
  const current = readSeenRejectionIds();
  const next = current.filter((seenId) => !sameUserId(seenId, listingId));
  if (next.length === current.length) return false;
  writeSeenRejectionIds(next);
  return true;
}

export function seedListingStatusSnapshot(listings) {
  if (!Array.isArray(listings)) return;
  listings.forEach((item) => {
    if (item?.id != null && item?.status) {
      listingStatusSnapshot.set(String(item.id), item.status);
    }
  });
}

/**
 * When a listing newly becomes approved/rejected, clear its "seen" entry so alerts fire again.
 * Returns true if local seen-state changed.
 */
export function applyListingAlertTransition(patch) {
  if (!patch?.id) return false;

  const id = String(patch.id);
  const previousStatus = listingStatusSnapshot.get(id);
  const nextStatus = patch.status ?? previousStatus;
  let changed = false;

  if (nextStatus === 'approved' && previousStatus !== 'approved') {
    changed = removeSeenApprovalId(id) || changed;
  }
  if (nextStatus === 'rejected' && previousStatus !== 'rejected') {
    changed = removeSeenRejectionId(id) || changed;
  }

  if (nextStatus) {
    listingStatusSnapshot.set(id, nextStatus);
  }

  return changed;
}

/** Navbar dashboard dot: unread messages + unseen rejected/approved listings. */
export function computeNavbarDashboardNotificationCount(listings, messages, userId) {
  const seenRejectionIds = readSeenRejectionIds();
  const seenApprovalIds = readSeenApprovalIds();
  const unseenRejectedCount = listings.filter((item) =>
    isUnseenRejectedListing(item, seenRejectionIds)
  ).length;
  const unseenApprovedCount = listings.filter((item) =>
    isUnseenApprovedListing(item, seenApprovalIds)
  ).length;
  const unreadCount = messages.filter(
    (message) =>
      !message.isTemp &&
      sameUserId(message.recipientId, userId) &&
      !message.read
  ).length;
  return unseenRejectedCount + unseenApprovedCount + unreadCount;
}

export function notifyDashboardNotificationsUpdated() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DASHBOARD_NOTIFICATIONS_UPDATED_EVENT));
}

/** Format notification badge counts (1–99, then 99+). */
export function formatAlertCount(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n > 99) return '99+';
  return String(n);
}

/** Unread received messages where the user is acting as a buyer (not the listing seller). */
export function isBuyerScopeMessage(message, userId) {
  return !message.listingSellerId || !sameUserId(message.listingSellerId, userId);
}

/** Unread received messages on listings the user sells. */
export function isSellerScopeMessage(message, userId) {
  return Boolean(message.listingSellerId) && sameUserId(message.listingSellerId, userId);
}

export function isBuyerScopeConversation(conversation, userId) {
  return (
    !conversation.listingSellerId ||
    !sameUserId(conversation.listingSellerId, userId)
  );
}

export function isSellerScopeConversation(conversation, userId) {
  return (
    Boolean(conversation.listingSellerId) &&
    sameUserId(conversation.listingSellerId, userId)
  );
}

export function countUnreadInScopedConversations(conversations, userId, scopePredicate) {
  return conversations
    .filter((conversation) => scopePredicate(conversation, userId))
    .reduce((sum, conversation) => sum + conversation.unreadCount, 0);
}

export function countUnreadReceivedMessages(messages, userId, scopePredicate) {
  return messages.filter(
    (message) =>
      !message.isTemp &&
      sameUserId(message.recipientId, userId) &&
      !message.read &&
      scopePredicate(message, userId)
  ).length;
}

export function isUnseenRejectedListing(item, seenRejectionIds) {
  return (
    item.status === 'rejected' &&
    !seenRejectionIds.some((seenId) => sameUserId(seenId, item.id))
  );
}

export function isUnseenApprovedListing(item, seenApprovalIds) {
  return (
    item.status === 'approved' &&
    !seenApprovalIds.some((seenId) => sameUserId(seenId, item.id))
  );
}

/** Unread messages in buyer-mode (Messages tab). */
export function countBuyerModeMessageNotifications(messages, userId) {
  return countUnreadReceivedMessages(messages, userId, isBuyerScopeMessage);
}

/** Unread messages in seller-mode (Messages tab). */
export function countSellerModeMessageNotifications(messages, userId) {
  return countUnreadReceivedMessages(messages, userId, isSellerScopeMessage);
}

/** Unread listing alerts in seller-mode (My Listings tab). */
export function countSellerModeListingNotifications(
  unseenRejectedListings,
  unseenApprovedListings = []
) {
  return unseenRejectedListings.length + unseenApprovedListings.length;
}

/** Total notifications across all tabs visible in buyer mode. */
export function countBuyerModeNotifications(messages, userId) {
  return countBuyerModeMessageNotifications(messages, userId);
}

/** Total notifications across all tabs visible in seller mode. */
export function countSellerModeNotifications(
  messages,
  userId,
  unseenRejectedListings,
  unseenApprovedListings = []
) {
  return (
    countSellerModeMessageNotifications(messages, userId) +
    countSellerModeListingNotifications(unseenRejectedListings, unseenApprovedListings)
  );
}

/** Shared styles for numeric alert badges in the dashboard toggle. */
export function dashboardToggleAlertBadgeClassName() {
  return 'ml-1 border-transparent bg-red-600 text-white text-[10px] font-semibold leading-none min-h-[18px] min-w-[18px] px-1 rounded-full flex items-center justify-center tabular-nums';
}
