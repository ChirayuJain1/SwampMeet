let io = null;

function setIO(socketServer) {
  io = socketServer;
}

function getIO() {
  return io;
}

function userRoom(userId) {
  return `user:${userId}`;
}

function emitMessageToUsers(message) {
  if (!io || !message) return;

  const senderRoom = userRoom(message.senderId);
  const recipientRoom = userRoom(message.recipientId);

  io.to(senderRoom).emit('message:new', message);

  if (recipientRoom !== senderRoom) {
    io.to(recipientRoom).emit('message:new', message);
  }
}

function emitMessageDeletedToUsers(message) {
  if (!io || !message) return;

  const senderRoom = userRoom(message.senderId);
  const recipientRoom = userRoom(message.recipientId);

  io.to(senderRoom).emit('message:deleted', message);

  if (recipientRoom !== senderRoom) {
    io.to(recipientRoom).emit('message:deleted', message);
  }
}

/** Push listing status/price changes to all connected clients (lightweight payload). */
function emitListingUpdated(listing, { deleted = false } = {}) {
  if (!io || !listing?.id) return;

  const payload = {
    id: String(listing.id),
    status: listing.status,
    price: listing.price,
    updatedAt: listing.updatedAt,
    rejectionReasons: listing.rejectionReasons,
    sellerId: listing.sellerId != null ? String(listing.sellerId) : undefined,
    ...(deleted ? { deleted: true } : {}),
  };

  io.emit('listing:updated', payload);
}

module.exports = {
  setIO,
  getIO,
  userRoom,
  emitMessageToUsers,
  emitMessageDeletedToUsers,
  emitListingUpdated,
};