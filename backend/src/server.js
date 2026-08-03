'use strict';

const http = require('http');
const app = require('./app');
const db = require('./config/db');
const { initSockets } = require('./sockets');

const PORT = Number(process.env.PORT) || 5050;
const HOST = '0.0.0.0';
const server = http.createServer(app);

initSockets(server);

server.on('error', (err) => {
  console.error('Server error:', err);
});

server.listen(PORT, HOST, () => {
  console.log(`SwampMeet API listening on http://${HOST}:${PORT}`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received. Closing server...`);

  server.close(async (serverError) => {
    try {
      await db.end();
    } catch (dbError) {
      console.error('Database shutdown error:', dbError);
    }

    if (serverError) {
      console.error('HTTP shutdown error:', serverError);
      process.exit(1);
    }

    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
