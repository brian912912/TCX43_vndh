import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import request from 'supertest';
import { connectDatabase } from '../src/database.js';
import { seedDemoData, seedOwnerAccount, DEMO_PASSWORD } from '../src/seed.js';
import { createApp } from '../src/server.js';
import { createMemoryMongo, memoryMongoClient } from './memoryMongo.js';

const jwtSecret = 'test-secret';
const env = {
  NODE_ENV: 'test',
  JWT_SECRET: jwtSecret,
  FRONTEND_URL: 'http://localhost:3000',
  PAYMENT_BANK_BIN: '970422',
  PAYMENT_ACCOUNT_NUMBER: '0123456789',
  PAYMENT_ACCOUNT_NAME: 'GLOBAL FRIEND TEST',
  OWNER_EMAIL: 'owner@example.test',
  OWNER_PASSWORD: 'OwnerPassword123!',
  PLATFORM_FEE_PERCENT: '10',
};

let db;
let app;

test('requires a MongoDB URI rather than silently using local storage', async () => {
  await assert.rejects(
    connectDatabase(''),
    /MONGODB_URI is required/
  );
});

async function login(email) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password: DEMO_PASSWORD })
    .expect(200);
  return response.body;
}

async function loginOwner() {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: env.OWNER_EMAIL, password: env.OWNER_PASSWORD })
    .expect(200);
  return response.body;
}

async function availableStartDate(guideId = 'guide-anh') {
  const dates = await db.collection('guide_availability')
    .find({ guide_id: guideId, status: 'available' })
    .toArray();
  const nextDate = dates
    .map((record) => record.date)
    .sort()
    .find((date) => new Date(`${date}T10:00:00+07:00`).getTime() > Date.now() + 60_000);
  assert.ok(nextDate, 'expected a future guide availability date');
  return new Date(`${nextDate}T10:00:00+07:00`).toISOString();
}

async function createBooking(travelerToken, { guideId = 'guide-anh', hours = 2 } = {}) {
  return request(app)
    .post('/api/v1/bookings')
    .set('Authorization', `Bearer ${travelerToken}`)
    .send({
      guideId,
      startDate: await availableStartDate(guideId),
      hours,
      phone: '0901234567',
    })
    .expect(201);
}

beforeEach(async () => {
  db = createMemoryMongo();
  await seedDemoData(db);
  await seedOwnerAccount(db, env);
  app = createApp({ db, client: memoryMongoClient, env });
});

test('seeds diverse guide data and creates a local VietQR for half after guide confirmation', async () => {
  const list = await request(app).get('/api/v1/guides').expect(200);
  assert.equal(list.body.data.length, 12);
  assert.ok(list.body.data.every((guide) => guide.rate > 0 && guide.isDemo));

  const traveler = await login('lan.traveler@example.test');
  const bookingResponse = await createBooking(traveler.token, { hours: 3 });
  const booking = bookingResponse.body.data;
  assert.equal(booking.totalAmount, 1_350_000);
  assert.equal(booking.depositAmount, 675_000);
  assert.equal(booking.status, 'pending');

  await request(app)
    .post(`/api/v1/bookings/${booking.id}/deposit`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(409);

  const guide = await login('anh.guide@example.test');
  const confirmed = await request(app)
    .patch(`/api/v1/guides/bookings/${booking.id}/status`)
    .set('Authorization', `Bearer ${guide.token}`)
    .send({ status: 'upcoming' })
    .expect(200);
  assert.equal(confirmed.body.data.status, 'awaiting_deposit');

  const paymentResponse = await request(app)
    .post(`/api/v1/bookings/${booking.id}/deposit`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(201);
  assert.match(paymentResponse.body.data.qrDataUrl, /^data:image\/png;base64,/);
  assert.equal(paymentResponse.body.data.amountVnd, 675_000);
  assert.equal(paymentResponse.body.data.recipient.accountNumber, env.PAYMENT_ACCOUNT_NUMBER);
  assert.ok(paymentResponse.body.data.reference);
});

test('requires manual payment verification, records both installments, and supports reviews', async () => {
  const traveler = await login('lan.traveler@example.test');
  const guide = await login('anh.guide@example.test');
  const admin = await loginOwner();
  const booking = (await createBooking(traveler.token)).body.data;
  const authorized = { Authorization: `Bearer ${guide.token}` };
  await request(app)
    .patch(`/api/v1/guides/bookings/${booking.id}/status`)
    .set(authorized)
    .send({ status: 'upcoming' })
    .expect(200);

  const payment = (await request(app)
    .post(`/api/v1/bookings/${booking.id}/deposit`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(201)).body.data;
  await request(app)
    .post(`/api/v1/payments/${payment.paymentId}/claim`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(200);
  const unpaid = (await request(app)
    .get(`/api/v1/bookings/${booking.id}`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(200)).body.data;
  assert.equal(unpaid.depositStatus, 'unpaid');
  assert.equal(unpaid.status, 'awaiting_deposit');
  const pending = await request(app)
    .get('/api/v1/admin/payments/pending')
    .set('Authorization', `Bearer ${admin.token}`)
    .expect(200);
  assert.equal(pending.body.data.length, 1);
  await request(app)
    .post(`/api/v1/admin/payments/${payment.paymentId}/review`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ action: 'confirm', note: 'Đã đối chiếu sao kê' })
    .expect(200);
  const paidBooking = (await request(app)
    .get(`/api/v1/bookings/${booking.id}`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(200)).body.data;
  assert.equal(paidBooking.depositStatus, 'paid');
  assert.equal(paidBooking.status, 'upcoming');

  await request(app)
    .post('/api/v1/chats/guide-anh/messages')
    .set('Authorization', `Bearer ${traveler.token}`)
    .send({
      kind: 'location',
      content: 'Shared location',
      latitude: 10.7769,
      longitude: 106.7009,
    })
    .expect(201);
  const guideMessages = await request(app)
    .get('/api/v1/chats/guide-anh/messages')
    .query({ travelerId: 'traveler-lan' })
    .set(authorized)
    .expect(200);
  assert.deepEqual(guideMessages.body.data.messages[0].coords, {
    latitude: 10.7769,
    longitude: 106.7009,
  });

  await request(app)
    .post(`/api/v1/bookings/${booking.id}/completion`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(409);
  await db.collection('bookings').updateOne(
    { id: booking.id },
    { $set: { start_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString() } }
  );
  await request(app)
    .post(`/api/v1/bookings/${booking.id}/completion`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(200);
  const completed = await request(app)
    .post(`/api/v1/bookings/${booking.id}/completion`)
    .set(authorized)
    .expect(200);
  assert.equal(completed.body.data.status, 'completed');

  const balance = (await request(app)
    .post(`/api/v1/bookings/${booking.id}/balance`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(201)).body.data;
  assert.equal(balance.amountVnd, 450_000);
  await request(app)
    .post(`/api/v1/payments/${balance.paymentId}/claim`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(200);
  await request(app)
    .post(`/api/v1/admin/payments/${balance.paymentId}/review`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ action: 'confirm', note: 'Đã đối chiếu sao kê' })
    .expect(200);

  await request(app)
    .post(`/api/v1/bookings/${booking.id}/reviews`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .send({ rating: 5, comment: 'Rất tuyệt' })
    .expect(201);
  await request(app)
    .post(`/api/v1/bookings/${booking.id}/reviews`)
    .set(authorized)
    .send({ rating: 4, comment: 'Khách thân thiện' })
    .expect(201);
  await request(app)
    .post(`/api/v1/bookings/${booking.id}/reviews`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .send({ rating: 5, comment: 'Gửi lại' })
    .expect(409);

  const wallet = await request(app)
    .get('/api/v1/guides/wallet/summary')
    .set(authorized)
    .expect(200);
  assert.equal(wallet.body.data.gross, 900_000);
  assert.equal(wallet.body.data.fees, 90_000);
  assert.equal(wallet.body.data.net, 810_000);
});

test('requires guide confirmation and payment account configuration before a deposit', async () => {
  const traveler = await login('lan.traveler@example.test');
  const booking = (await createBooking(traveler.token)).body.data;
  await request(app)
    .post(`/api/v1/bookings/${booking.id}/deposit`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(409);
  const guide = await login('anh.guide@example.test');
  await request(app)
    .patch(`/api/v1/guides/bookings/${booking.id}/status`)
    .set('Authorization', `Bearer ${guide.token}`)
    .send({ status: 'upcoming' })
    .expect(200);
  const appWithoutBank = createApp({
    db,
    client: memoryMongoClient,
    env: { ...env, PAYMENT_BANK_BIN: '', PAYMENT_ACCOUNT_NUMBER: '', PAYMENT_ACCOUNT_NAME: '' },
  });
  await request(appWithoutBank)
    .post(`/api/v1/bookings/${booking.id}/deposit`)
    .set('Authorization', `Bearer ${traveler.token}`)
    .expect(503);
});

test('uses database guide context and persists AI chat messages', async () => {
  const sessionId = 'd40e8b01-11ab-4e31-b6c1-3fc93c4456f5';
  let providerPayload;
  app = createApp({
    db,
    client: memoryMongoClient,
    env: { ...env, GEMINI_API_KEY: 'test-key' },
    fetchImpl: async (url, options) => {
      assert.match(url, /generativelanguage\.googleapis\.com/);
      providerPayload = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Bạn có thể chọn guide ở Hà Nội.' }] } }],
        }),
      };
    },
  });

  const reply = await request(app)
    .post('/api/v1/ai/chat')
    .send({ sessionId, message: 'Có hướng dẫn viên ở Hà Nội không?' })
    .expect(200);
  assert.equal(reply.body.data.reply, 'Bạn có thể chọn guide ở Hà Nội.');
  assert.match(providerPayload.systemInstruction.parts[0].text, /Nguyễn Minh Anh/);
  assert.equal(providerPayload.contents[0].role, 'user');
  assert.equal(await db.collection('ai_chat_messages').countDocuments({ session_id: sessionId }), 2);

  const history = await request(app)
    .get(`/api/v1/ai/chat/${sessionId}`)
    .expect(200);
  assert.deepEqual(history.body.data.messages.map(({ role }) => role), ['user', 'model']);

  await request(app)
    .delete(`/api/v1/ai/chat/${sessionId}`)
    .expect(204);
  assert.equal(await db.collection('ai_chat_messages').countDocuments({ session_id: sessionId }), 0);
});

test('returns a configuration error instead of simulating AI replies', async () => {
  await request(app)
    .post('/api/v1/ai/chat')
    .send({
      sessionId: 'd40e8b01-11ab-4e31-b6c1-3fc93c4456f5',
      message: 'Tìm hướng dẫn viên ở Huế',
    })
    .expect(503);
});

test('sends email OTP, creates role-specific accounts, and publishes completed guide profiles', async () => {
  let sentMessage;
  app = createApp({
    db,
    client: memoryMongoClient,
    env: {
      ...env,
      SMTP_HOST: 'smtp.example.test',
      SMTP_USER: 'smtp-user',
      SMTP_PASS: 'smtp-password',
      SMTP_FROM: 'Global Friend <no-reply@example.test>',
    },
    sendMail: async (message) => { sentMessage = message; },
  });
  const registration = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Guide Test',
      email: 'guide.test@example.test',
      password: 'SecurePass123!',
      role: 'guide',
    })
    .expect(202);
  assert.match(registration.body.message, /sent/i);
  assert.doesNotMatch(JSON.stringify(registration.body), /\d{6}/);
  assert.equal(sentMessage.to, 'guide.test@example.test');
  const otp = sentMessage.text.match(/\d{6}/)[0];

  await request(app)
    .post('/api/auth/verify-otp')
    .send({ email: 'guide.test@example.test', otp: otp === '000000' ? '000001' : '000000' })
    .expect(400);
  const verified = await request(app)
    .post('/api/auth/verify-otp')
    .send({ email: 'guide.test@example.test', otp })
    .expect(201);
  assert.equal(verified.body.user.role, 'guide');
  assert.equal(verified.body.user.profileCompleted, false);
  assert.equal((await request(app).get('/api/v1/guides').expect(200)).body.data.length, 12);

  await request(app)
    .put('/api/v1/guides/profile/me')
    .set('Authorization', `Bearer ${verified.body.token}`)
    .send({
      name: 'Guide Test',
      location: 'Huế',
      bio: 'Hướng dẫn viên địa phương, am hiểu lịch sử và ẩm thực cố đô Huế.',
      tags: ['Lịch sử', 'Ẩm thực'],
      languages: ['Tiếng Việt', 'English'],
      hourlyRate: 425000,
    })
    .expect(200);
  const publicGuides = (await request(app).get('/api/v1/guides').expect(200)).body.data;
  assert.equal(publicGuides.length, 13);
  assert.equal(publicGuides.find((guide) => guide.id === verified.body.user.id).rate, 425000);
});

test('negotiated guide offers create a booking at the agreed price and schedule', async () => {
  const traveler = await login('lan.traveler@example.test');
  const guide = await login('anh.guide@example.test');
  const offer = (await request(app)
    .post('/api/v1/chats/guide-anh/messages')
    .set('Authorization', `Bearer ${traveler.token}`)
    .send({
      kind: 'offer',
      amountVnd: 510000,
      startDate: await availableStartDate(),
      hours: 2,
      content: 'Đề xuất giá cho chuyến đi',
    })
    .expect(201)).body.data;
  assert.equal(offer.offer.status, 'open');

  const booking = (await request(app)
    .post(`/api/v1/chats/guide-anh/offers/${offer.id}/accept`)
    .set('Authorization', `Bearer ${guide.token}`)
    .send({ phone: '0901234567' })
    .expect(201)).body.data.booking;
  assert.equal(booking.status, 'awaiting_deposit');
  assert.equal(booking.hourlyRate, 510000);
  assert.equal(booking.totalAmount, 1_020_000);
  assert.equal(booking.depositAmount, 510_000);

  await request(app)
    .post(`/api/v1/chats/guide-anh/offers/${offer.id}/accept`)
    .set('Authorization', `Bearer ${guide.token}`)
    .send({ phone: '0901234567' })
    .expect(409);
});
