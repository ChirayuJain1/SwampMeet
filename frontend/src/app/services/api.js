import {
  applyListingAlertTransition,
  notifyDashboardNotificationsUpdated,
} from '../utils/alertCount';
import { notifyListingUpdated } from '../utils/listingLiveUpdates';
import { notifyWishlistNotificationsRefresh } from '../utils/wishlistNotifications';

function notifyListingMutations(listingOrPatch) {
  if (listingOrPatch) {
    applyListingAlertTransition(listingOrPatch);
    notifyListingUpdated(listingOrPatch);
  }
  notifyWishlistNotificationsRefresh();
  notifyDashboardNotificationsUpdated();
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

async function handleResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const body = response.status === 204
    ? null
    : contentType.includes('application/json')
      ? await response.json()
      : await response.text();

  if (!response.ok) {
    const message = typeof body === 'object' && body?.error
      ? body.error
      : typeof body === 'string' && body.trim()
        ? body
        : `API error: ${response.status}`;
    throw new Error(message);
  }

  return body;
}

const pathSegment = (value) => encodeURIComponent(String(value));

// ── Auth ────────────────────────────────────────────────────────────────────

export async function registerUser({ email, name, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name, password }),
  });
  return handleResponse(response);
}

export async function loginUser({ email, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handleResponse(response);
}

// ── Listings ────────────────────────────────────────────────────────────────

export async function fetchListingById(id) {
  const response = await fetch(`${API_BASE_URL}/listings/${pathSegment(id)}`);
  return handleResponse(response);
}

export async function fetchAllListings() {
  const response = await fetch(`${API_BASE_URL}/listings`);
  return handleResponse(response);
}

export async function fetchMyListings(sellerId) {
  const response = await fetch(`${API_BASE_URL}/listings?seller_id=${pathSegment(sellerId)}`);
  return handleResponse(response);
}

export async function createListing(data) {
  const response = await fetch(`${API_BASE_URL}/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await handleResponse(response);
  notifyListingMutations(result);
  return result;
}

export async function updateListing(id, data) {
  const response = await fetch(`${API_BASE_URL}/listings/${pathSegment(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await handleResponse(response);
  notifyListingMutations(result);
  return result;
}

export async function updateListingStatus(id, status, rejectionReasons) {
  const response = await fetch(`${API_BASE_URL}/listings/${pathSegment(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, rejectionReasons }),
  });
  const result = await handleResponse(response);
  notifyListingMutations(result);
  return result;
}

export async function deleteListing(id, sellerId) {
  const response = await fetch(`${API_BASE_URL}/listings/${pathSegment(id)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: sellerId ? JSON.stringify({ sellerId }) : undefined,
  });
  const result = await handleResponse(response);
  notifyListingMutations({ id: String(id), deleted: true });
  return result;
}

// ── Search ──────────────────────────────────────────────────────────────────

export async function searchListings({ q = '', category = '' } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.append('q', q.trim());
  if (category.trim()) params.append('category', category.trim());
  const response = await fetch(`${API_BASE_URL}/search?${params.toString()}`);
  return handleResponse(response);
}

// ── Messages ────────────────────────────────────────────────────────────────

export async function fetchMessages(userId) {
  const response = await fetch(`${API_BASE_URL}/messages?user_id=${pathSegment(userId)}`);
  return handleResponse(response);
}

export async function fetchAdminMessages() {
  const response = await fetch(`${API_BASE_URL}/messages/admin`);
  return handleResponse(response);
}

export async function sendMessage({ senderId, recipientId, listingId, content }) {
  const response = await fetch(`${API_BASE_URL}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId, recipientId, listingId, content }),
  });
  return handleResponse(response);
}

export async function sendAdminReply({ adminId, recipientId, content }) {
  const response = await fetch(`${API_BASE_URL}/messages/admin-reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminId, recipientId, content }),
  });
  return handleResponse(response);
}

export async function sendSupportMessage({ senderId, content, source }) {
  const response = await fetch(`${API_BASE_URL}/messages/support`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId, content, source }),
  });
  return handleResponse(response);
}

export async function markMessageAsRead(messageId) {
  const response = await fetch(`${API_BASE_URL}/messages/${pathSegment(messageId)}/read`, {
    method: 'PATCH',
  });
  return handleResponse(response);
}

export async function deleteConversation({ userId, otherUserId, listingId }) {
  const response = await fetch(`${API_BASE_URL}/messages/conversation`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, otherUserId, listingId }),
  });
  return handleResponse(response);
}

export async function deleteMessage(messageId, userId) {
  const response = await fetch(`${API_BASE_URL}/messages/${pathSegment(messageId)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  return handleResponse(response);
}

// ── Users (admin) ───────────────────────────────────────────────────────────

export async function fetchAllUsers() {
  const response = await fetch(`${API_BASE_URL}/users`);
  return handleResponse(response);
}

export async function deleteUser(userId) {
  const response = await fetch(`${API_BASE_URL}/users/${pathSegment(userId)}`, {
    method: 'DELETE',
  });
  return handleResponse(response);
}

export async function promoteUserToAdmin(userId) {
  const response = await fetch(`${API_BASE_URL}/users/${pathSegment(userId)}/promote`, {
    method: 'PATCH',
  });
  return handleResponse(response);
}

export async function demoteUserFromAdmin(userId) {
  const response = await fetch(`${API_BASE_URL}/users/${pathSegment(userId)}/demote`, {
    method: 'PATCH',
  });
  return handleResponse(response);
}

// ── User Profile ─────────────────────────────────────────────────────────────

export async function updateUserProfile(userId, { displayName }) {
  const response = await fetch(`${API_BASE_URL}/users/${pathSegment(userId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName }),
  });
  return handleResponse(response);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const response = await fetch(`${API_BASE_URL}/users/${pathSegment(userId)}/password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return handleResponse(response);
}

// ── Wishlists ─────────────────────────────────────────────────────────────────

export async function fetchWishlist(userId) {
  const response = await fetch(`${API_BASE_URL}/wishlists?user_id=${pathSegment(userId)}`);
  return handleResponse(response);
}

export async function fetchWishlistListings(userId) {
  const response = await fetch(`${API_BASE_URL}/wishlists/listings?user_id=${pathSegment(userId)}`);
  return handleResponse(response);
}

export async function addWishlistItem({ userId, listingId }) {
  const response = await fetch(`${API_BASE_URL}/wishlists`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, listingId }),
  });
  return handleResponse(response);
}

export async function removeWishlistItem({ userId, listingId }) {
  const response = await fetch(`${API_BASE_URL}/wishlists`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, listingId }),
  });
  return handleResponse(response);
}

// ── Categories ───────────────────────────────────────────────────────────────

export async function fetchCategories() {
  const response = await fetch(`${API_BASE_URL}/categories`);
  return handleResponse(response);
}
