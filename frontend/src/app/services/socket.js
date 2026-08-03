import { io } from 'socket.io-client';
import { notifyListingUpdated } from '../utils/listingLiveUpdates';

// Socket.IO normally shares the browser origin. Set VITE_SOCKET_URL only when
// the realtime server is hosted separately from the frontend.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

let socket = null;
let joinedUserId = null;
let listingBridgeAttached = false;

function attachListingUpdatedBridge() {
  if (listingBridgeAttached) return;
  listingBridgeAttached = true;
  getSocket().on('listing:updated', (patch) => notifyListingUpdated(patch));
}

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      // Allow polling as a fallback so messages still flow if the
      // reverse proxy hasn't been configured for WebSocket upgrades yet.
      transports: ['websocket', 'polling'],
    });
    // Re-join personal room after any reconnect so messages are never lost.
    socket.on('connect', () => {
      if (joinedUserId) {
        socket.emit('user:join', { userId: joinedUserId });
      }
    });
  }

  return socket;
}

export function connectSocket(userId) {
  const activeSocket = getSocket();
  attachListingUpdatedBridge();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  const nextUserId = userId != null ? String(userId) : null;
  if (nextUserId && joinedUserId !== nextUserId) {
    joinedUserId = nextUserId;
    activeSocket.emit('user:join', { userId: nextUserId });
  } else if (!nextUserId) {
    joinedUserId = null;
  }

  return activeSocket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    joinedUserId = null;
    listingBridgeAttached = false;
  }
}

export function onNewMessage(callback) {
  const activeSocket = getSocket();
  activeSocket.on('message:new', callback);

  return () => {
    activeSocket.off('message:new', callback);
  };
}

export function onMessageDeleted(callback) {
  const activeSocket = getSocket();
  activeSocket.on('message:deleted', callback);

  return () => {
    activeSocket.off('message:deleted', callback);
  };
}

export function sendSocketMessage(payload, callback) {
  const activeSocket = getSocket();
  activeSocket.emit('message:send', payload, callback);
}

export function markSocketMessageAsRead(messageId, callback) {
  const activeSocket = getSocket();
  activeSocket.emit('message:read', { messageId }, callback);
}

export function onListingUpdated(callback) {
  const activeSocket = getSocket();
  activeSocket.on('listing:updated', callback);

  return () => {
    activeSocket.off('listing:updated', callback);
  };
}