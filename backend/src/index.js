import 'dotenv/config';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { connectDatabase } from './database.js';
import { seedDemoData, seedOwnerAccount } from './seed.js';
import { createApp } from './server.js';

const { db, client } = await connectDatabase(
  process.env.MONGODB_URI,
  process.env.MONGODB_DB_NAME || 'global_friend'
);

const server = createServer();
const allowedOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const io = new Server(server, { cors: { origin: allowedOrigins } });
const jwtSecret = process.env.JWT_SECRET || 'development-only-secret-change-before-deploy';

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch {
    return next(new Error('Invalid or expired session'));
  }
  db.collection('users').findOne(
    { id: payload.sub, role: 'guide' },
    { projection: { _id: 0, id: 1, role: 1 } }
  ).then((user) => {
    if (!user) return next(new Error('Guide authentication required'));
    socket.data.user = user;
    return next();
  }).catch(() => next(new Error('Unable to verify guide account')));
});

io.on('connection', (socket) => {
  socket.on('join_guide_room', (guideId) => {
    if (guideId === socket.data.user.id) socket.join(`guide:${guideId}`);
  });
  socket.on('leave_guide_room', (guideId) => {
    if (guideId === socket.data.user.id) socket.leave(`guide:${guideId}`);
  });
});

server.on('request', createApp({ db, client, env: process.env, io }));
const port = Number(process.env.PORT || 5003);
if (process.env.NODE_ENV !== 'production' && process.env.SEED_DEMO_DATA !== 'false') {
  const seeded = await seedDemoData(db);
  console.log(`MongoDB demo data ready (${seeded.users} accounts, ${seeded.guides} guides).`);
}
if (await seedOwnerAccount(db, process.env)) {
  console.log('Configured owner account is ready.');
}

server.listen(port, () => console.log(`Global Friend API listening on http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      client.close().then(() => process.exit(0));
    });
  });
}
