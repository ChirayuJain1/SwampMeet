const { Server } = require('socket.io');
const messageService = require('./services/message.service');
const { setIO, userRoom, emitMessageToUsers } = require('./config/socket');

function initSockets(httpServer) {
  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length ? allowedOrigins : true,
      methods: ['GET', 'POST'],
    },
    // Allow polling fallback so connections survive behind reverse proxies
    // that haven't been configured for WebSocket upgrades.
    transports: ['websocket', 'polling'],
    pingTimeout: 20000,
    pingInterval: 10000,
  });

  setIO(io);

  io.on('connection', (socket) => {
    socket.on('user:join', ({ userId } = {}) => {
      if (!userId) return;

      socket.data.userId = String(userId);
      socket.join(userRoom(userId));
    });

    socket.on('message:send', async (payload = {}, ack) => {
      try {
        const { senderId, recipientId, listingId, content } = payload;

        if (!senderId || !recipientId || !content?.trim()) {
          const error = {
            error: 'senderId, recipientId, and content are required',
          };

          if (typeof ack === 'function') ack(error);
          return;
        }

        const message = await messageService.sendMessage({
          senderId,
          recipientId,
          listingId: listingId || null,
          content: content.trim(),
        });

        emitMessageToUsers(message);

        if (typeof ack === 'function') {
          ack({ message });
        }
      } catch (err) {
        console.error('Socket message send error:', err);

        if (typeof ack === 'function') {
          ack({ error: 'Failed to send message' });
        }
      }
    });

    socket.on('message:read', async ({ messageId } = {}, ack) => {
      try {
        if (!messageId) return;

        await messageService.markMessageAsRead(messageId);

        if (typeof ack === 'function') {
          ack({ success: true });
        }
      } catch (err) {
        console.error('Socket mark read error:', err);

        if (typeof ack === 'function') {
          ack({ error: 'Failed to mark message as read' });
        }
      }
    });
  });

  return io;
}

module.exports = { initSockets };