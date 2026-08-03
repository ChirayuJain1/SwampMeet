/** Local + cross-tab signal that a listing changed (mirrors socket `listing:updated`). */
export const LISTING_UPDATED_EVENT = 'listingUpdated';

export function notifyListingUpdated(patch) {
  if (typeof window === 'undefined' || !patch?.id) return;
  window.dispatchEvent(new CustomEvent(LISTING_UPDATED_EVENT, { detail: patch }));
}

export function subscribeListingUpdates(callback, { debounceMs = 0 } = {}) {
  if (typeof window === 'undefined') return () => {};

  let debounceTimer = null;
  const handler = (event) => {
    if (!debounceMs) {
      callback(event.detail);
      return;
    }
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      callback(event.detail);
    }, debounceMs);
  };

  window.addEventListener(LISTING_UPDATED_EVENT, handler);
  return () => {
    clearTimeout(debounceTimer);
    window.removeEventListener(LISTING_UPDATED_EVENT, handler);
  };
}

export function patchListingRecord(item, patch) {
  if (!item || String(item.id) !== String(patch.id)) return item;
  return {
    ...item,
    status: patch.status ?? item.status,
    price: patch.price ?? item.price,
    rejectionReasons: patch.rejectionReasons ?? item.rejectionReasons,
    updatedAt: patch.updatedAt ? new Date(patch.updatedAt) : item.updatedAt,
  };
}

/** Merge a live listing patch into a collection (seller dashboard, admin tables). */
export function applyListingPatch(items, patch) {
  const id = String(patch.id);
  if (patch.deleted) {
    return items.filter((item) => String(item.id) !== id);
  }
  const exists = items.some((item) => String(item.id) === id);
  if (!exists) return items;
  return items.map((item) => patchListingRecord(item, patch));
}

/** Whether a seller-owned patch should trigger refetching My Listings (unknown listing). */
export function shouldRefetchMyListingsForPatch(items, patch, sellerId) {
  if (!patch?.id || patch.deleted || !sellerId) return false;
  const exists = items.some((item) => String(item.id) === String(patch.id));
  if (exists) return false;
  return patch.sellerId != null && String(patch.sellerId) === String(sellerId);
}

/** Browse/home: drop listings that are no longer approved. */
export function applyBrowseListingPatch(items, patch) {
  const id = String(patch.id);
  if (patch.deleted || (patch.status && patch.status !== 'approved')) {
    return items.filter((item) => String(item.id) !== id);
  }
  return applyListingPatch(items, patch);
}

/** Wishlist grid: patch in-place or drop removed listings. */
export function applyWishlistListingPatch(items, patch) {
  const id = String(patch.id);
  if (patch.deleted) {
    return items.filter((item) => String(item.id) !== id);
  }
  if (!items.some((item) => String(item.id) === id)) return items;
  return items.map((item) => patchListingRecord(item, patch));
}
