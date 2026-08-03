export function sameUserId(a, b) {
  return a != null && b != null && String(a) === String(b);
}

export function getMessageDisplayText(message, viewerUserId) {
  if (!message?.isDeleted) return message?.content ?? '';

  const isOwn = sameUserId(message.senderId, viewerUserId);
  return isOwn
    ? 'You deleted this message'
    : `${message.senderName || 'Someone'} deleted this message`;
}
