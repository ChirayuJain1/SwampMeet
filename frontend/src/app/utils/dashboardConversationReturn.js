/**
 * Persist / restore dashboard state when viewing an item from a conversation,
 * or when opening a conversation from item detail after messaging.
 */

export const CONVERSATION_RETURN_KEYS = {
  active: 'dashboardReturnToConversation',
  role: 'dashboardRestoreBuyerSeller',
  pageScroll: 'dashboardScrollPosition',
  threadScroll: 'conversationThreadScrollPosition',
  itemId: 'conversationItemId',
  otherUserId: 'conversationOtherUserId',
  otherUserName: 'conversationOtherUserName',
  /** Bumped on each "view conversation" from item detail (open intent). */
  openNonce: 'dashboardConversationOpenNonce',
  /** Bumped on each persist before "view item" from dashboard (return intent). */
  returnGeneration: 'dashboardConversationReturnGeneration',
};

const {
  active,
  role,
  pageScroll,
  threadScroll,
  itemId,
  otherUserId,
  otherUserName,
  openNonce,
  returnGeneration,
} = CONVERSATION_RETURN_KEYS;

export function parseStoredInt(value) {
  if (value == null || value === '') return null;
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : n;
}

function bumpSessionCounter(key) {
  const next = String(Date.now());
  sessionStorage.setItem(key, next);
  return next;
}

export function getOpenBootstrapToken() {
  return sessionStorage.getItem(openNonce) ?? '0';
}

export function getReturnBootstrapToken() {
  return sessionStorage.getItem(returnGeneration) ?? '0';
}

/** True only when returning from an item view (not "open conversation" from item detail). */
export function hasPendingConversationReturn() {
  return isConversationReturnActive();
}

export function hasStoredConversationTarget() {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    return (
      sessionStorage.getItem(itemId) != null &&
      sessionStorage.getItem(otherUserId) != null
    );
  } catch {
    return false;
  }
}

export function isConversationReturnActive() {
  try {
    return sessionStorage.getItem(active) === 'true';
  } catch {
    return false;
  }
}

export function readRestoreDashboardRole() {
  const saved = sessionStorage.getItem(role);
  return saved === 'buyer' || saved === 'seller' ? saved : null;
}

export function readConversationReturnSnapshot(locationState = null) {
  const fromState = locationState ?? {};
  const roleFromState =
    fromState.dashboardRole === 'buyer' || fromState.dashboardRole === 'seller'
      ? fromState.dashboardRole
      : null;
  return {
    itemId: fromState.conversationItemId ?? sessionStorage.getItem(itemId),
    otherUserId: fromState.conversationOtherUserId ?? sessionStorage.getItem(otherUserId),
    otherUserName:
      fromState.conversationOtherUserName ?? sessionStorage.getItem(otherUserName),
    dashboardRole: roleFromState ?? readRestoreDashboardRole(),
    pageScrollY: parseStoredInt(sessionStorage.getItem(pageScroll)),
    threadScrollTop: parseStoredInt(sessionStorage.getItem(threadScroll)),
    isReturn: isConversationReturnActive(),
    isOpen: Boolean(fromState.openConversation && !fromState.returnToConversation),
  };
}

/** Persist conversation target for "return from item" (scroll + modal restore). */
export function syncConversationReturnSnapshot(snapshot) {
  if (!snapshot.itemId || !snapshot.otherUserId) return false;
  sessionStorage.setItem(itemId, String(snapshot.itemId));
  sessionStorage.setItem(otherUserId, String(snapshot.otherUserId));
  if (snapshot.otherUserName != null) {
    sessionStorage.setItem(otherUserName, snapshot.otherUserName);
  }
  sessionStorage.setItem(active, 'true');
  return true;
}

/** Persist conversation target for "view conversation" after messaging (no return scroll). */
export function syncConversationOpenSnapshot(snapshot) {
  if (!snapshot.itemId || !snapshot.otherUserId) return false;
  sessionStorage.setItem(itemId, String(snapshot.itemId));
  sessionStorage.setItem(otherUserId, String(snapshot.otherUserId));
  if (snapshot.otherUserName != null) {
    sessionStorage.setItem(otherUserName, snapshot.otherUserName);
  }
  sessionStorage.removeItem(active);
  sessionStorage.removeItem(pageScroll);
  sessionStorage.removeItem(threadScroll);
  const restoreRole = snapshot.dashboardRole ?? 'buyer';
  sessionStorage.setItem(role, restoreRole);
  return true;
}

export function prepareOpenConversationFromItem({
  itemId: listingId,
  otherUserId: peerId,
  otherUserName: peerName,
  dashboardRole: restoreRole = 'buyer',
}) {
  bumpSessionCounter(openNonce);
  syncConversationOpenSnapshot({
    itemId: listingId,
    otherUserId: peerId,
    otherUserName: peerName,
    dashboardRole: restoreRole,
  });
}

export function buildOpenConversationNavigateState({
  itemId: listingId,
  otherUserId: peerId,
  otherUserName: peerName,
  dashboardRole: restoreRole = 'buyer',
}) {
  return {
    openConversation: true,
    conversationItemId: String(listingId),
    conversationOtherUserId: String(peerId),
    conversationOtherUserName: peerName ?? undefined,
    dashboardRole: restoreRole,
  };
}

export function persistConversationReturnSnapshot({
  itemId: listingId,
  otherUserId: peerId,
  otherUserName: peerName,
  dashboardRole: restoreRole,
  messagesTabScrollY,
  threadScrollTop = 0,
}) {
  bumpSessionCounter(returnGeneration);
  sessionStorage.removeItem('dashboardReturnToListings');
  sessionStorage.setItem(itemId, String(listingId));
  sessionStorage.setItem(otherUserId, String(peerId));
  if (peerName != null) {
    sessionStorage.setItem(otherUserName, peerName);
  }
  sessionStorage.setItem(threadScroll, String(threadScrollTop ?? 0));
  sessionStorage.setItem(pageScroll, String(messagesTabScrollY ?? 0));
  sessionStorage.setItem(active, 'true');
  if (restoreRole === 'buyer' || restoreRole === 'seller') {
    sessionStorage.setItem(role, restoreRole);
  }
}

export function clearConversationReturnSession() {
  sessionStorage.removeItem(pageScroll);
  sessionStorage.removeItem(active);
  sessionStorage.removeItem(role);
  sessionStorage.removeItem(itemId);
  sessionStorage.removeItem(otherUserId);
  sessionStorage.removeItem(otherUserName);
  sessionStorage.removeItem(threadScroll);
  sessionStorage.removeItem(openNonce);
  sessionStorage.removeItem(returnGeneration);
}

export function shouldOpenConversation(locationState) {
  if (isConversationReturnActive()) return false;
  return Boolean(locationState?.openConversation && !locationState?.returnToConversation);
}

export function shouldRestoreConversationReturn(locationState = null) {
  const state = locationState ?? {};
  return isConversationReturnActive() || Boolean(state.returnToConversation);
}

export function buildOpenBootstrapId(locationKey, snapshot) {
  return `open:${locationKey}:${getOpenBootstrapToken()}:${snapshot.itemId}:${snapshot.otherUserId}`;
}

export function buildReturnBootstrapId(locationKey, snapshot) {
  return `return:${locationKey}:${getReturnBootstrapToken()}:${snapshot.itemId}:${snapshot.otherUserId}`;
}

export function buildDashboardReturnNavigateState(snapshot) {
  if (!snapshot?.itemId || !snapshot?.otherUserId) return null;
  return {
    returnToConversation: true,
    conversationItemId: snapshot.itemId,
    conversationOtherUserId: snapshot.otherUserId,
    conversationOtherUserName: snapshot.otherUserName ?? undefined,
    ...(snapshot.dashboardRole ? { dashboardRole: snapshot.dashboardRole } : {}),
  };
}

export function navigateBackToDashboardConversation(navigate) {
  const snapshot = readConversationReturnSnapshot();
  if (!snapshot.itemId || !snapshot.otherUserId) {
    navigate('/dashboard');
    return;
  }
  bumpSessionCounter(returnGeneration);
  sessionStorage.setItem(active, 'true');
  const state = buildDashboardReturnNavigateState(snapshot);
  navigate('/dashboard', { replace: true, state });
}

export function applyWindowScrollY(scrollY, messagesTabScrollRef) {
  window.scrollTo(0, scrollY);
  if (messagesTabScrollRef) {
    messagesTabScrollRef.current = scrollY;
  }
}

/**
 * Retry scroll application until settled or maxAttempts (rAF-driven).
 * @returns cleanup function
 */
export function retryScrollUntilSettled(applyOnce, isSettled, options = 12) {
  const config =
    typeof options === 'number' ? { maxAttempts: options } : options;
  const { maxAttempts = 12, onComplete } = config;

  let cancelled = false;
  let attempts = 0;

  const tick = () => {
    if (cancelled) return;
    applyOnce();
    const settled = isSettled();
    if (settled || attempts >= maxAttempts) {
      onComplete?.(settled);
      return;
    }
    attempts += 1;
    requestAnimationFrame(tick);
  };

  const frame = requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setTimeout(tick, 0);
    });
  });

  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
  };
}
