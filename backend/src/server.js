import bcrypt from 'bcryptjs';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import { createHash, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { GridFSBucket, ObjectId } from 'mongodb';
import nodemailer from 'nodemailer';
import { createDynamicAccount, findBank, renderDataUrl } from 'vietqr-node';
import { createVnpayPaymentUrl, verifyVnpayParams } from './vnpay.js';

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const collection = (db, name) => db.collection(name);
const nowIso = () => new Date().toISOString();
const hashOtp = (otp, secret) => createHash('sha256').update(`${secret}:${otp}`).digest();
const vietnamDateKey = (date) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(date);
const hasImageSignature = (buffer, contentType) => {
  if (!Buffer.isBuffer(buffer)) return false;
  if (contentType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (contentType === 'image/png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (contentType === 'image/webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
};
const configuredPaymentRecipient = (env) => ({
  bankBin: env.PAYMENT_BANK_BIN,
  bankName: findBank(env.PAYMENT_BANK_BIN)?.short_name || env.PAYMENT_BANK_BIN,
  accountNumber: env.PAYMENT_ACCOUNT_NUMBER,
  accountName: env.PAYMENT_ACCOUNT_NAME,
});

async function publicGuideRow(db, guide) {
  if (guide.profile_completed === false || !guide.hourly_rate_vnd || !guide.location) return null;
  const [user, reviews] = await Promise.all([
    collection(db, 'users').findOne({ id: guide.user_id }),
    collection(db, 'reviews').find({ reviewee_id: guide.user_id }).toArray(),
  ]);
  if (!user) return null;
  const average = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0;
  return {
    id: guide.user_id,
    name: user.name,
    location: guide.location,
    avatar: guide.avatar,
    rating: Number(average.toFixed(1)),
    reviews: reviews.length,
    bio: guide.bio,
    tags: guide.tags || [],
    rate: guide.hourly_rate_vnd,
    languages: guide.languages || [],
    isDemo: Boolean(guide.is_demo),
  };
}

async function findBooking(db, bookingId, options) {
  const booking = await collection(db, 'bookings').findOne({ id: bookingId }, options);
  if (!booking) return null;
  const [traveler, guideUser, guide] = await Promise.all([
    collection(db, 'users').findOne({ id: booking.traveler_id }, options),
    collection(db, 'users').findOne({ id: booking.guide_id }, options),
    collection(db, 'guides').findOne({ user_id: booking.guide_id }, options),
  ]);
  if (!traveler || !guideUser || !guide) return null;
  return {
    ...booking,
    traveler_name: traveler.name,
    traveler_email: traveler.email,
    guide_name: guideUser.name,
    guide_location: guide.location,
    guide_avatar: guide.avatar,
  };
}

async function bookingResponse(db, booking) {
  if (!booking) return null;
  const [reviews, payments] = await Promise.all([
    collection(db, 'reviews')
      .find({ booking_id: booking.id })
      .sort({ created_at: 1 })
      .toArray(),
    collection(db, 'payments')
      .find({ booking_id: booking.id })
      .sort({ created_at: -1 })
      .toArray(),
  ]);
  const latestPaymentStatus = (type) => payments.find((payment) => payment.type === type)?.status || 'unpaid';
  const reviewResponses = await Promise.all(reviews.map(async (review) => {
    const [reviewer, reviewee] = await Promise.all([
      collection(db, 'users').findOne({ id: review.reviewer_id }),
      collection(db, 'users').findOne({ id: review.reviewee_id }),
    ]);
    return {
      id: review.id,
      reviewerId: review.reviewer_id,
      reviewerName: reviewer?.name || '',
      revieweeId: review.reviewee_id,
      revieweeName: reviewee?.name || '',
      rating: review.rating,
      comment: review.comment,
      createdAt: review.created_at,
    };
  }));
  return {
    id: booking.id,
    _id: booking.id,
    guide: {
      id: booking.guide_id,
      name: booking.guide_name,
      location: booking.guide_location,
      avatar: booking.guide_avatar,
    },
    traveler: {
      id: booking.traveler_id,
      name: booking.traveler_name,
      email: booking.traveler_email,
    },
    touristId: { id: booking.traveler_id, name: booking.traveler_name },
    guideId: booking.guide_id,
    startDate: booking.start_at,
    endDate: new Date(new Date(booking.start_at).getTime() + booking.hours * 60 * 60 * 1000).toISOString(),
    hours: booking.hours,
    phone: booking.phone,
    currency: 'VND',
    hourlyRate: booking.hourly_rate_vnd,
    totalAmount: booking.total_amount_vnd,
    depositAmount: booking.deposit_amount_vnd,
    depositStatus: booking.deposit_status,
    balanceStatus: booking.balance_status || 'unpaid',
    depositTransferStatus: latestPaymentStatus('deposit'),
    balanceTransferStatus: latestPaymentStatus('balance'),
    status: booking.status,
    travelerCompleted: Boolean(booking.traveler_completed),
    guideCompleted: Boolean(booking.guide_completed),
    reviews: reviewResponses,
    createdAt: booking.created_at,
  };
}

async function runTransaction(client, operation) {
  if (!client) return operation(undefined);
  const session = client.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export function createApp({ db, client, env = process.env, io, fetchImpl = globalThis.fetch, sendMail } = {}) {
  if (!db) throw new Error('createApp requires a MongoDB database instance');
  if (env.NODE_ENV === 'production' && !env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be configured in production');
  }
  const platformFee = Number(env.PLATFORM_FEE_PERCENT || 0);
  if (!Number.isFinite(platformFee) || platformFee < 0 || platformFee > 100) {
    throw new Error('PLATFORM_FEE_PERCENT must be between 0 and 100');
  }
  const jwtSecret = env.JWT_SECRET || 'development-only-secret-change-before-deploy';
  const app = express();
  const avatarBucket = new GridFSBucket(db, { bucketName: 'guide_avatars' });
  const allowedOrigins = (env.CORS_ORIGINS || env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by CORS'));
    },
  }));
  app.use(express.json({ limit: '1mb' }));

  const authenticate = (req, res, next) => {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ status: 'error', message: 'Please log in to continue' });
    }
    let payload;
    try {
      payload = jwt.verify(token, jwtSecret);
    } catch {
      return res.status(401).json({ status: 'error', message: 'Session expired. Please log in again' });
    }
    collection(db, 'users').findOne(
      { id: payload.sub },
      { projection: { _id: 0, id: 1, email: 1, name: 1, role: 1 } }
    ).then((user) => {
      if (!user) return res.status(401).json({ status: 'error', message: 'Account no longer exists' });
      req.user = user;
      return next();
    }).catch(next);
  };
  const requireRole = (role) => (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ status: 'error', message: `Only ${role} accounts can perform this action` });
    }
    return next();
  };
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 'error', message: 'Too many login attempts. Please try again later.' },
  });
  const registrationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 'error', message: 'Too many registration attempts. Please try again later.' },
  });
  const aiChatLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 'error', message: 'Bạn gửi quá nhiều tin nhắn. Vui lòng thử lại sau.' },
  });

  app.get('/api/health', asyncRoute(async (req, res) => {
    await db.command({ ping: 1 });
    return res.json({ status: 'ok', database: 'connected' });
  }));

  app.post('/api/auth/register', registrationLimiter, asyncRoute(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const roleInput = String(req.body?.role || '').toLowerCase();
    const role = ['guide', 'tour guide', 'tourguide'].includes(roleInput)
      ? 'guide'
      : ['traveler', 'tourist', 'traveller'].includes(roleInput) ? 'traveler' : '';
    if (name.length < 2 || name.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        password.length < 8 || password.length > 72 || !role) {
      return res.status(400).json({
        status: 'error',
        message: 'Provide a valid name, email, password (8-72 characters), and account type',
      });
    }
    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.SMTP_FROM) {
      return res.status(503).json({ status: 'error', message: 'Email verification is not configured on the server' });
    }
    if (await collection(db, 'users').findOne({ email })) {
      return res.status(409).json({ status: 'error', message: 'An account already exists for this email' });
    }

    const pending = await collection(db, 'otp_pending').findOne({ email });
    const now = Date.now();
    if (pending && new Date(pending.resend_after).getTime() > now) {
      return res.status(429).json({ status: 'error', message: 'Please wait before requesting another verification code' });
    }
    const otp = String(randomInt(100000, 1000000));
    const passwordHash = await bcrypt.hash(password, 12);
    const otpHash = hashOtp(otp, jwtSecret).toString('hex');
    const expiresAt = new Date(now + 10 * 60 * 1000);
    await collection(db, 'otp_pending').updateOne(
      { email },
      {
        $set: {
          email,
          name,
          role,
          password_hash: passwordHash,
          otp_hash: otpHash,
          attempts: 0,
          expires_at: expiresAt,
          resend_after: new Date(now + 60 * 1000),
          updated_at: nowIso(),
        },
      },
      { upsert: true }
    );

    try {
      const mailMessage = {
        from: env.SMTP_FROM,
        to: email,
        subject: 'Mã xác minh tài khoản Global Friend',
        text: `Mã xác minh của bạn là ${otp}. Mã có hiệu lực trong 10 phút.`,
        html: `<p>Mã xác minh tài khoản Global Friend của bạn:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${otp}</p><p>Mã có hiệu lực trong 10 phút. Không chia sẻ mã này với người khác.</p>`,
      };
      if (sendMail) {
        await sendMail(mailMessage);
      } else {
        const port = Number(env.SMTP_PORT || 587);
        const transporter = nodemailer.createTransport({
          host: env.SMTP_HOST,
          port,
          secure: env.SMTP_SECURE === 'true' || port === 465,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        });
        await transporter.sendMail(mailMessage);
      }
    } catch (error) {
      await collection(db, 'otp_pending').deleteOne({ email, otp_hash: otpHash });
      throw error;
    }
    return res.status(202).json({ message: 'Verification code sent to your email' });
  }));

  app.post('/api/auth/verify-otp', registrationLimiter, asyncRoute(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const pending = await collection(db, 'otp_pending').findOne({ email });
    if (!pending || new Date(pending.expires_at).getTime() <= Date.now()) {
      if (pending) await collection(db, 'otp_pending').deleteOne({ email });
      return res.status(400).json({ status: 'error', message: 'Verification code is invalid or expired' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ status: 'error', message: 'Enter the 6-digit verification code' });
    }
    const candidateHash = hashOtp(otp, jwtSecret);
    const expectedHash = Buffer.from(pending.otp_hash, 'hex');
    const valid = candidateHash.length === expectedHash.length &&
      timingSafeEqual(candidateHash, expectedHash);
    if (!valid) {
      const attempts = Number(pending.attempts || 0) + 1;
      if (attempts >= 5) {
        await collection(db, 'otp_pending').deleteOne({ email });
      } else {
        await collection(db, 'otp_pending').updateOne({ email }, { $set: { attempts } });
      }
      return res.status(400).json({
        status: 'error',
        message: attempts >= 5 ? 'Too many incorrect codes. Request a new code.' : 'Verification code is incorrect',
      });
    }

    const user = {
      id: randomUUID(),
      email: pending.email,
      name: pending.name,
      role: pending.role,
      password_hash: pending.password_hash,
      created_at: nowIso(),
    };
    try {
      await runTransaction(client, async (session) => {
        const options = session ? { session } : undefined;
        await collection(db, 'users').insertOne(user, options);
        if (user.role === 'guide') {
          await collection(db, 'guides').insertOne({
            user_id: user.id,
            location: '',
            avatar: '',
            bio: '',
            tags: [],
            languages: [],
            hourly_rate_vnd: 0,
            profile_completed: false,
            is_demo: false,
            created_at: nowIso(),
          }, options);
        }
        await collection(db, 'otp_pending').deleteOne({ email }, options);
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ status: 'error', message: 'An account already exists for this email' });
      }
      throw error;
    }
    const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: '12h' });
    return res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        ...(user.role === 'guide' ? { guideId: user.id } : {}),
        ...(user.role === 'guide' ? { profileCompleted: false } : {}),
      },
    });
  }));

  app.post('/api/auth/login', loginLimiter, asyncRoute(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ status: 'error', message: 'Email and password are required' });
    }
    const user = await collection(db, 'users').findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ status: 'error', message: 'Email or password is incorrect' });
    }
    const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: '12h' });
    const guideProfile = user.role === 'guide'
      ? await collection(db, 'guides').findOne({ user_id: user.id })
      : null;
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        ...(user.role === 'guide' ? { guideId: user.id } : {}),
        ...(user.role === 'guide' ? { profileCompleted: Boolean(guideProfile && guideProfile.profile_completed !== false) } : {}),
      },
    });
  }));

  app.get('/api/v1/guides', asyncRoute(async (req, res) => {
    const guideDocs = await collection(db, 'guides').find({}).sort({ user_id: 1 }).toArray();
    const guides = (await Promise.all(guideDocs.map((guide) => publicGuideRow(db, guide))))
      .filter(Boolean);
    return res.json({ data: guides });
  }));

  app.get('/api/v1/guides/:guideId/availability', asyncRoute(async (req, res) => {
    const guide = await collection(db, 'guides').findOne({ user_id: req.params.guideId });
    if (!guide || guide.profile_completed === false) {
      return res.status(404).json({ status: 'error', message: 'Guide not found' });
    }
    const month = Number(req.query.month);
    const year = Number(req.query.year);
    if (!Number.isInteger(month) || month < 1 || month > 12 ||
        !Number.isInteger(year) || year < 2000 || year > 2200) {
      return res.status(400).json({ status: 'error', message: 'A valid month and year are required' });
    }
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const end = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const availability = await collection(db, 'guide_availability')
      .find({ guide_id: guide.user_id, date: { $gte: start, $lt: end } })
      .toArray();
    return res.json({
      data: {
        dates: availability
          .filter((record) => record.status === 'available')
          .map((record) => record.date),
      },
    });
  }));

  app.get('/api/v1/guides/profile/me', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const [guide, user] = await Promise.all([
      collection(db, 'guides').findOne({ user_id: req.user.id }),
      collection(db, 'users').findOne({ id: req.user.id }),
    ]);
    if (!guide || !user) return res.status(404).json({ status: 'error', message: 'Guide profile not found' });
    return res.json({
      data: {
        profile: {
          name: user.name,
          location: guide.location || '',
          bio: guide.bio || '',
          avatar: guide.avatar || '',
          tags: guide.tags || [],
          languages: guide.languages || [],
          hourlyRate: guide.hourly_rate_vnd || 0,
          profileCompleted: guide.profile_completed === true,
        },
      },
    });
  }));

  app.put('/api/v1/guides/profile/me', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const location = String(req.body?.location || '').trim();
    const bio = String(req.body?.bio || '').trim();
    const tags = req.body?.tags;
    const languages = req.body?.languages;
    const hourlyRate = Number(req.body?.hourlyRate);
    if (name.length < 2 || name.length > 100 || location.length < 2 || location.length > 120 ||
        bio.length < 20 || bio.length > 1500 ||
        !Number.isSafeInteger(hourlyRate) || hourlyRate < 50000 || hourlyRate > 10000000 ||
        !Array.isArray(tags) || tags.length < 1 || tags.length > 10 ||
        !Array.isArray(languages) || languages.length < 1 || languages.length > 8 ||
        [...tags, ...languages].some((value) => typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 40)) {
      return res.status(400).json({
        status: 'error',
        message: 'Complete your name, location, 20-1500 character bio, specialties, languages, and a valid hourly rate',
      });
    }
    const guideUpdate = await collection(db, 'guides').updateOne(
      { user_id: req.user.id },
      {
        $set: {
          location,
          bio,
          tags: [...new Set(tags.map((value) => value.trim()))],
          languages: [...new Set(languages.map((value) => value.trim()))],
          hourly_rate_vnd: hourlyRate,
          profile_completed: true,
          updated_at: nowIso(),
        },
      }
    );
    if (!guideUpdate.matchedCount) return res.status(404).json({ status: 'error', message: 'Guide profile not found' });
    await collection(db, 'users').updateOne({ id: req.user.id }, { $set: { name, updated_at: nowIso() } });
    return res.json({ data: { message: 'Guide profile saved' } });
  }));

  app.post(
    '/api/v1/guides/profile/avatar',
    authenticate,
    requireRole('guide'),
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }),
    asyncRoute(async (req, res) => {
      const contentType = req.get('content-type')?.split(';')[0].trim();
      if (!hasImageSignature(req.body, contentType) || req.body.length > 3 * 1024 * 1024) {
        return res.status(400).json({ status: 'error', message: 'Upload a JPEG, PNG, or WebP image up to 3 MB' });
      }
      const upload = avatarBucket.openUploadStream(`${req.user.id}-${randomUUID()}`, {
        metadata: { user_id: req.user.id, content_type: contentType },
      });
      await new Promise((resolve, reject) => {
        upload.once('error', reject);
        upload.once('finish', resolve);
        upload.end(req.body);
      });
      const avatar = `/api/v1/guides/avatar/${upload.id.toString()}`;
      const guide = await collection(db, 'guides').findOne({ user_id: req.user.id });
      await collection(db, 'guides').updateOne(
        { user_id: req.user.id },
        { $set: { avatar, updated_at: nowIso() } }
      );
      const previousId = guide?.avatar?.match(/\/avatar\/([a-f\d]{24})$/i)?.[1];
      if (previousId && ObjectId.isValid(previousId)) {
        await avatarBucket.delete(new ObjectId(previousId));
      }
      return res.status(201).json({ data: { avatar } });
    })
  );

  app.get('/api/v1/guides/avatar/:fileId', asyncRoute(async (req, res, next) => {
    if (!ObjectId.isValid(req.params.fileId)) {
      return res.status(404).json({ status: 'error', message: 'Avatar not found' });
    }
    const file = await avatarBucket.find({ _id: new ObjectId(req.params.fileId) }).next();
    if (!file) return res.status(404).json({ status: 'error', message: 'Avatar not found' });
    const contentType = file.metadata?.content_type;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      return res.status(415).json({ status: 'error', message: 'Unsupported avatar format' });
    }
    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    avatarBucket.openDownloadStream(file._id).on('error', next).pipe(res);
  }));

  app.get('/api/v1/ai/chat/:sessionId', aiChatLimiter, asyncRoute(async (req, res) => {
    const { sessionId } = req.params;
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(sessionId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid chat session' });
    }
    const messages = await collection(db, 'ai_chat_messages')
      .find({ session_id: sessionId })
      .sort({ created_at: 1, id: 1 })
      .limit(100)
      .toArray();
    return res.json({
      data: {
        messages: messages.map(({ role, content, created_at }) => ({
          role,
          content,
          timestamp: created_at,
        })),
      },
    });
  }));

  app.delete('/api/v1/ai/chat/:sessionId', aiChatLimiter, asyncRoute(async (req, res) => {
    const { sessionId } = req.params;
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(sessionId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid chat session' });
    }
    await collection(db, 'ai_chat_messages').deleteMany({ session_id: sessionId });
    return res.status(204).end();
  }));

  app.post('/api/v1/ai/chat', aiChatLimiter, asyncRoute(async (req, res) => {
    const sessionId = String(req.body?.sessionId || '');
    const message = String(req.body?.message || '').trim();
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(sessionId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid chat session' });
    }
    if (!message || message.length > 2000) {
      return res.status(400).json({ status: 'error', message: 'Message must contain 1-2000 characters' });
    }
    if (!env.GEMINI_API_KEY) {
      return res.status(503).json({ status: 'error', message: 'AI chat is not configured on the server' });
    }

    const [history, guideDocs] = await Promise.all([
      collection(db, 'ai_chat_messages')
        .find({ session_id: sessionId })
        .sort({ created_at: -1, id: -1 })
        .limit(12)
        .toArray(),
      collection(db, 'guides').find({}).limit(50).toArray(),
    ]);
    const guideContext = (await Promise.all(guideDocs.map((guide) => publicGuideRow(db, guide))))
      .filter(Boolean)
      .map((guide) => ({
        id: guide.id,
        name: guide.name,
        location: guide.location,
        hourlyRateVnd: guide.rate,
        languages: guide.languages,
        interests: guide.tags,
        bio: guide.bio,
      }));
    const contents = [...history.reverse(), { role: 'user', content: message }].map(({ role, content }) => ({
      role: role === 'model' ? 'model' : 'user',
      parts: [{ text: content }],
    }));

    let response;
    try {
      const model = encodeURIComponent(env.GEMINI_MODEL || 'gemini-2.5-flash');
      response = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: `Bạn là trợ lý tư vấn du lịch của Global Friend. Trả lời bằng tiếng Việt, hữu ích và súc tích. Chỉ khẳng định thông tin hướng dẫn viên dựa trên dữ liệu dưới đây; không tự bịa giá, tình trạng còn lịch hay chính sách. Hướng dẫn khách đăng nhập, thương lượng lịch và giá qua chat, chờ hướng dẫn viên xác nhận, sau đó thanh toán cọc 50% bằng VietQR. Giao dịch chỉ được ghi nhận sau khi quản trị viên đối chiếu ngân hàng. Dữ liệu hướng dẫn viên hiện có: ${JSON.stringify(guideContext)}`,
              }],
            },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
          }),
        }
      );
    } catch (error) {
      console.error('AI provider request failed:', error);
      const providerError = new Error('Không thể kết nối dịch vụ AI. Vui lòng thử lại sau.');
      providerError.status = 502;
      throw providerError;
    }
    if (!response.ok) {
      console.error('AI provider returned HTTP', response.status);
      const providerError = new Error('Dịch vụ AI tạm thời không khả dụng.');
      providerError.status = 502;
      throw providerError;
    }
    const result = await response.json();
    const reply = result?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();
    if (!reply) {
      const providerError = new Error('Dịch vụ AI không trả về nội dung. Vui lòng thử lại.');
      providerError.status = 502;
      throw providerError;
    }

    const createdAt = Date.now();
    await collection(db, 'ai_chat_messages').insertMany([
      {
        id: randomUUID(),
        session_id: sessionId,
        role: 'user',
        content: message,
        created_at: new Date(createdAt).toISOString(),
      },
      {
        id: randomUUID(),
        session_id: sessionId,
        role: 'model',
        content: reply,
        created_at: new Date(createdAt + 1).toISOString(),
      },
    ]);
    return res.json({ data: { reply } });
  }));

  app.get('/api/v1/guides/dashboard/stats', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const [earnings, bookings, reviews] = await Promise.all([
      collection(db, 'guide_earnings').find({ guide_id: req.user.id }).toArray(),
      collection(db, 'bookings').find({ guide_id: req.user.id }).toArray(),
      collection(db, 'reviews').find({ reviewee_id: req.user.id }).toArray(),
    ]);
    const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const lifetimeEarnings = earnings.reduce((sum, entry) => sum + entry.net_amount_vnd, 0);
    const weeklyEarnings = earnings.reduce((sum, entry) => (
      new Date(entry.created_at).getTime() >= weekStart ? sum + entry.net_amount_vnd : sum
    ), 0);
    const averageRating = reviews.length
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;
    return res.json({
      data: {
        newRequestsCount: bookings.filter((booking) => booking.status === 'pending').length,
        weeklyEarnings: { current: weeklyEarnings, diffPercentage: 0 },
        lifetimeEarnings,
        averageRating,
        reviewsCount: reviews.length,
        trustScore: 0,
        verificationStatus: 'Chưa xác minh',
      },
    });
  }));

  app.get('/api/v1/guides/bookings', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const status = String(req.query.status || '');
    const normalizedStatus = status === 'in-progress' ? 'in_progress' : status;
    const rows = await collection(db, 'bookings')
      .find({ guide_id: req.user.id })
      .sort({ start_at: 1 })
      .toArray();
    const filteredRows = rows.filter((booking) => (
      normalizedStatus === 'upcoming'
        ? ['awaiting_deposit', 'upcoming'].includes(booking.status)
        : !normalizedStatus || booking.status === normalizedStatus
    ));
    const bookings = await Promise.all(filteredRows.map(async ({ id }) => (
      bookingResponse(db, await findBooking(db, id))
    )));
    return res.json({ data: { bookings } });
  }));

  app.get('/api/v1/guides/availability', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const month = Number(req.query.month);
    const year = Number(req.query.year);
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2200) {
      return res.status(400).json({ status: 'error', message: 'A valid month and year are required' });
    }
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const end = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const availability = await collection(db, 'guide_availability')
      .find({ guide_id: req.user.id, date: { $gte: start, $lt: end } })
      .sort({ date: 1 })
      .project({ _id: 0, date: 1, status: 1 })
      .toArray();
    return res.json({ data: { availability } });
  }));

  app.post('/api/v1/guides/availability/toggle', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const dates = req.body?.dates;
    if (!Array.isArray(dates) || dates.length < 1 || dates.length > 31) {
      return res.status(400).json({ status: 'error', message: 'Provide between 1 and 31 availability updates' });
    }
    for (const item of dates) {
      const date = String(item.date || '');
      const parsedDate = new Date(`${date}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
          date < vietnamDateKey(new Date()) ||
          !['available', 'unavailable'].includes(item.status)) {
        return res.status(400).json({
          status: 'error',
          message: 'Each date must be today or later in YYYY-MM-DD format with an available/unavailable status',
        });
      }
    }
    const activeBookings = await collection(db, 'bookings')
      .find({ guide_id: req.user.id })
      .toArray();
    const cannotBlockDate = dates.some((item) => item.status === 'unavailable' &&
      activeBookings.some((booking) => {
        if (!['pending', 'awaiting_deposit', 'upcoming', 'in_progress'].includes(booking.status)) return false;
        const start = new Date(booking.start_at).getTime();
        const end = start + booking.hours * 60 * 60 * 1000;
        const dayStart = new Date(`${item.date}T00:00:00+07:00`).getTime();
        const dayEnd = dayStart + 24 * 60 * 60 * 1000;
        return start < dayEnd && end > dayStart;
      }));
    if (cannotBlockDate) {
      return res.status(409).json({
        status: 'error',
        message: 'A date with a pending or confirmed booking cannot be marked unavailable',
      });
    }
    const operations = dates.map((item) => ({
      updateOne: {
        filter: { guide_id: req.user.id, date: item.date },
        update: { $set: { status: item.status } },
        upsert: true,
      },
    }));
    await collection(db, 'guide_availability').bulkWrite(operations, { ordered: true });
    return res.json({ data: { updated: dates.length } });
  }));

  app.patch('/api/v1/guides/bookings/:bookingId/status', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const booking = await findBooking(db, req.params.bookingId);
    if (!booking || booking.guide_id !== req.user.id) {
      return res.status(404).json({ status: 'error', message: 'Booking not found' });
    }
    const requestedStatus = req.body?.status;
    const nextStatus = requestedStatus === 'upcoming' ? 'awaiting_deposit' : requestedStatus;
    if (!['awaiting_deposit', 'cancelled'].includes(nextStatus) || booking.status !== 'pending') {
      return res.status(409).json({ status: 'error', message: 'This booking cannot be changed to that status' });
    }
    await collection(db, 'bookings').updateOne(
      { id: booking.id, status: 'pending' },
      { $set: { status: nextStatus } }
    );
    return res.json({ data: await bookingResponse(db, await findBooking(db, booking.id)) });
  }));

  app.get('/api/v1/guides/wallet/summary', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const entries = await collection(db, 'guide_earnings')
      .find({ guide_id: req.user.id })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();
    const detailedEntries = await Promise.all(entries.map(async (entry) => {
      const booking = await collection(db, 'bookings').findOne({ id: entry.booking_id });
      const traveler = booking
        ? await collection(db, 'users').findOne({ id: booking.traveler_id })
        : null;
      return {
        ...entry,
        start_at: booking?.start_at || '',
        traveler_name: traveler?.name || '',
      };
    }));
    return res.json({
      data: {
        gross: entries.reduce((sum, entry) => sum + entry.gross_amount_vnd, 0),
        fees: entries.reduce((sum, entry) => sum + entry.fee_amount_vnd, 0),
        net: entries.reduce((sum, entry) => sum + entry.net_amount_vnd, 0),
        payment_count: entries.length,
        currency: 'VND',
        entries: detailedEntries,
      },
    });
  }));

  app.post('/api/v1/bookings', authenticate, requireRole('traveler'), asyncRoute(async (req, res) => {
    const { guideId, startDate, hours, phone } = req.body || {};
    const duration = Number(hours);
    const guide = await collection(db, 'guides').findOne({ user_id: String(guideId || '') });
    const start = new Date(startDate);
    if (!guide) return res.status(404).json({ status: 'error', message: 'Guide not found' });
    if (!guide.hourly_rate_vnd || guide.profile_completed === false) {
      return res.status(409).json({ status: 'error', message: 'This guide has not completed their profile yet' });
    }
    if (!Number.isInteger(duration) || duration < 1 || duration > 24) {
      return res.status(400).json({ status: 'error', message: 'Hours must be between 1 and 24' });
    }
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() - 60_000) {
      return res.status(400).json({ status: 'error', message: 'Choose a valid future start date and time' });
    }
    if (!/^[+()\d\s-]{8,20}$/.test(String(phone || ''))) {
      return res.status(400).json({ status: 'error', message: 'A valid contact phone number is required' });
    }
    const day = vietnamDateKey(start);
    const availability = await collection(db, 'guide_availability').findOne({
      guide_id: guide.user_id,
      date: day,
    });
    if (!availability || availability.status !== 'available') {
      return res.status(409).json({ status: 'error', message: 'The guide is not available on the selected date' });
    }
    const end = start.getTime() + duration * 60 * 60 * 1000;
    const existingBookings = await collection(db, 'bookings')
      .find({ guide_id: guide.user_id })
      .toArray();
    const hasConflict = existingBookings.some((booking) => (
      ['pending', 'awaiting_deposit', 'upcoming', 'in_progress'].includes(booking.status) &&
      start.getTime() < new Date(booking.start_at).getTime() + booking.hours * 60 * 60 * 1000 &&
      end > new Date(booking.start_at).getTime()
    ));
    if (hasConflict) {
      return res.status(409).json({ status: 'error', message: 'This time overlaps another guide booking' });
    }
    const total = guide.hourly_rate_vnd * duration;
    const id = randomUUID();
    await collection(db, 'bookings').insertOne({
      id,
      traveler_id: req.user.id,
      guide_id: guide.user_id,
      phone: String(phone).trim(),
      start_at: start.toISOString(),
      hours: duration,
      hourly_rate_vnd: guide.hourly_rate_vnd,
      total_amount_vnd: total,
      deposit_amount_vnd: Math.ceil(total / 2),
      deposit_status: 'unpaid',
      balance_status: 'unpaid',
      status: 'pending',
      traveler_completed: false,
      guide_completed: false,
      created_at: nowIso(),
    });
    if (io) {
      io.to(`guide:${guide.user_id}`).emit('new_booking_request', {
        booking: {
          id,
          touristId: { name: req.user.name },
          totalAmount: total,
          currency: 'VND',
        },
      });
    }
    return res.status(201).json({
      data: await bookingResponse(db, await findBooking(db, id)),
    });
  }));

  app.get('/api/v1/bookings/:bookingId', authenticate, asyncRoute(async (req, res) => {
    const booking = await findBooking(db, req.params.bookingId);
    if (!booking || ![booking.traveler_id, booking.guide_id].includes(req.user.id)) {
      return res.status(404).json({ status: 'error', message: 'Booking not found' });
    }
    return res.json({ data: await bookingResponse(db, booking) });
  }));

  app.post('/api/v1/bookings/:bookingId/deposit', authenticate, requireRole('traveler'), asyncRoute(async (req, res) => {
    const booking = await findBooking(db, req.params.bookingId);
    if (!booking || booking.traveler_id !== req.user.id) {
      return res.status(404).json({ status: 'error', message: 'Booking not found' });
    }
    if (booking.deposit_status === 'paid' || booking.status !== 'awaiting_deposit') {
      return res.status(409).json({ status: 'error', message: 'The guide must confirm this booking before the deposit can be paid' });
    }
    if (!env.PAYMENT_BANK_BIN || !env.PAYMENT_ACCOUNT_NUMBER || !env.PAYMENT_ACCOUNT_NAME) {
      return res.status(503).json({ status: 'error', message: 'Manual bank transfer is not configured on the server' });
    }
    const existing = (await collection(db, 'payments').find({
      booking_id: booking.id,
      type: 'deposit',
    }).toArray()).find((payment) => ['awaiting_transfer', 'pending_review'].includes(payment.status));
    if (existing?.status === 'pending_review') {
      return res.status(409).json({ status: 'error', message: 'Your deposit transfer is already awaiting manual verification' });
    }
    const txnRef = existing?.txn_ref || `GF${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    const paymentId = existing?.id || randomUUID();
    const amountVnd = booking.deposit_amount_vnd;
    const qrPayload = createDynamicAccount(
      env.PAYMENT_BANK_BIN,
      env.PAYMENT_ACCOUNT_NUMBER,
      amountVnd,
      txnRef
    );
    const qrDataUrl = await renderDataUrl(qrPayload, { template: 'qr_only', format: 'png', size: 500 });
    if (!existing) {
      await collection(db, 'payments').insertOne({
        id: paymentId,
        booking_id: booking.id,
        type: 'deposit',
        txn_ref: txnRef,
        amount_vnd: amountVnd,
        status: 'awaiting_transfer',
        bank_txn_no: null,
        created_at: nowIso(),
        updated_at: nowIso(),
      });
    }
    return res.status(existing ? 200 : 201).json({
      data: {
        paymentId,
        qrDataUrl,
        amountVnd,
        reference: txnRef,
        recipient: configuredPaymentRecipient(env),
        currency: 'VND',
      },
    });
  }));

  const createBalancePayment = async (booking, req, res) => {
    if (booking.traveler_id !== req.user.id) {
      return res.status(404).json({ status: 'error', message: 'Booking not found' });
    }
    if (booking.status !== 'completed' || booking.deposit_status !== 'paid' ||
        (booking.balance_status || 'unpaid') === 'paid') {
      return res.status(409).json({ status: 'error', message: 'The remaining balance is payable after both sides confirm the trip is complete' });
    }
    if (!env.PAYMENT_BANK_BIN || !env.PAYMENT_ACCOUNT_NUMBER || !env.PAYMENT_ACCOUNT_NAME) {
      return res.status(503).json({ status: 'error', message: 'Manual bank transfer is not configured on the server' });
    }
    const amountVnd = booking.total_amount_vnd - booking.deposit_amount_vnd;
    const existing = (await collection(db, 'payments').find({
      booking_id: booking.id,
      type: 'balance',
    }).toArray()).find((payment) => ['awaiting_transfer', 'pending_review'].includes(payment.status));
    if (existing?.status === 'pending_review') {
      return res.status(409).json({ status: 'error', message: 'Your balance transfer is already awaiting manual verification' });
    }
    const paymentId = existing?.id || randomUUID();
    const reference = existing?.txn_ref || `GF${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    const qrPayload = createDynamicAccount(
      env.PAYMENT_BANK_BIN,
      env.PAYMENT_ACCOUNT_NUMBER,
      amountVnd,
      reference
    );
    const qrDataUrl = await renderDataUrl(qrPayload, { template: 'qr_only', format: 'png', size: 500 });
    if (!existing) {
      await collection(db, 'payments').insertOne({
        id: paymentId,
        booking_id: booking.id,
        type: 'balance',
        txn_ref: reference,
        amount_vnd: amountVnd,
        status: 'awaiting_transfer',
        bank_txn_no: null,
        created_at: nowIso(),
        updated_at: nowIso(),
      });
    }
    return res.status(existing ? 200 : 201).json({
      data: {
        paymentId,
        qrDataUrl,
        amountVnd,
        reference,
        recipient: configuredPaymentRecipient(env),
        currency: 'VND',
      },
    });
  };

  app.post('/api/v1/bookings/:bookingId/balance', authenticate, requireRole('traveler'), asyncRoute(async (req, res) => {
    const booking = await collection(db, 'bookings').findOne({ id: req.params.bookingId });
    if (!booking) return res.status(404).json({ status: 'error', message: 'Booking not found' });
    return createBalancePayment(booking, req, res);
  }));

  app.post('/api/v1/payments/:paymentId/claim', authenticate, requireRole('traveler'), asyncRoute(async (req, res) => {
    const payment = await collection(db, 'payments').findOne({ id: req.params.paymentId });
    const booking = payment ? await collection(db, 'bookings').findOne({ id: payment.booking_id }) : null;
    if (!payment || !booking || booking.traveler_id !== req.user.id) {
      return res.status(404).json({ status: 'error', message: 'Payment not found' });
    }
    const result = await collection(db, 'payments').updateOne(
      { id: payment.id, status: 'awaiting_transfer' },
      { $set: { status: 'pending_review', claimed_at: nowIso(), updated_at: nowIso() } }
    );
    if (!result.modifiedCount) {
      return res.status(409).json({ status: 'error', message: 'This transfer is already awaiting review or is no longer payable' });
    }
    return res.json({ data: { status: 'pending_review' } });
  }));

  app.get('/api/v1/admin/payments/pending', authenticate, requireRole('admin'), asyncRoute(async (req, res) => {
    const payments = await collection(db, 'payments')
      .find({ status: 'pending_review' })
      .sort({ claimed_at: 1 })
      .toArray();
    const data = await Promise.all(payments.map(async (payment) => {
      const booking = await collection(db, 'bookings').findOne({ id: payment.booking_id });
      const traveler = booking
        ? await collection(db, 'users').findOne({ id: booking.traveler_id })
        : null;
      return {
        id: payment.id,
        bookingId: payment.booking_id,
        type: payment.type,
        reference: payment.txn_ref,
        amountVnd: payment.amount_vnd,
        claimedAt: payment.claimed_at,
        travelerName: traveler?.name || '',
        travelerEmail: traveler?.email || '',
      };
    }));
    return res.json({ data });
  }));

  app.post('/api/v1/admin/payments/:paymentId/review', authenticate, requireRole('admin'), asyncRoute(async (req, res) => {
    const action = String(req.body?.action || '');
    const note = String(req.body?.note || '').trim();
    if (!['confirm', 'reject'].includes(action) || note.length > 500 ||
        (action === 'reject' && note.length < 4)) {
      return res.status(400).json({ status: 'error', message: 'Provide a confirm/reject action and a reason when rejecting' });
    }
    const payment = await collection(db, 'payments').findOne({
      id: req.params.paymentId,
      status: 'pending_review',
    });
    if (!payment) return res.status(404).json({ status: 'error', message: 'Pending payment not found' });
    const fee = Math.floor(payment.amount_vnd * platformFee / 100);
    const outcome = await runTransaction(client, async (session) => {
      const options = session ? { session } : undefined;
      const current = await collection(db, 'payments').findOne({
        id: payment.id,
        status: 'pending_review',
      }, options);
      if (!current) return false;
      const status = action === 'confirm' ? 'paid' : 'rejected';
      const updated = await collection(db, 'payments').updateOne(
        { id: current.id, status: 'pending_review' },
        {
          $set: {
            status,
            reviewed_by: req.user.id,
            reviewed_at: nowIso(),
            review_note: note,
            updated_at: nowIso(),
          },
        },
        options
      );
      if (!updated.modifiedCount) return false;
      if (action === 'reject') return true;

      const booking = await collection(db, 'bookings').findOne({ id: current.booking_id }, options);
      if (!booking) throw new Error('Booking for payment not found');
      if (current.type === 'deposit') {
        if (booking.status !== 'awaiting_deposit' || booking.deposit_status !== 'unpaid') {
          throw new Error('Booking is not awaiting this deposit');
        }
        await collection(db, 'bookings').updateOne(
          { id: booking.id },
          { $set: { deposit_status: 'paid', status: 'upcoming' } },
          options
        );
      } else if (current.type === 'balance') {
        if (booking.status !== 'completed' || booking.deposit_status !== 'paid' ||
            (booking.balance_status || 'unpaid') === 'paid') {
          throw new Error('Booking is not awaiting this balance');
        }
        await collection(db, 'bookings').updateOne(
          { id: booking.id },
          { $set: { balance_status: 'paid' } },
          options
        );
      } else {
        throw new Error('Unsupported payment type');
      }
      await collection(db, 'guide_earnings').insertOne({
        id: randomUUID(),
        payment_id: current.id,
        guide_id: booking.guide_id,
        booking_id: booking.id,
        gross_amount_vnd: current.amount_vnd,
        fee_amount_vnd: fee,
        net_amount_vnd: current.amount_vnd - fee,
        created_at: nowIso(),
      }, options);
      return true;
    });
    if (!outcome) return res.status(409).json({ status: 'error', message: 'This payment has already been reviewed' });
    return res.json({ data: { id: payment.id, status: action === 'confirm' ? 'paid' : 'rejected' } });
  }));

  const settlePayment = async (params) => {
    const payments = collection(db, 'payments');
    const payment = await payments.findOne({ txn_ref: String(params.vnp_TxnRef || '') });
    if (!payment) return { code: '01', message: 'Order not found' };
    const paidAmount = Number(params.vnp_Amount) / 100;
    if (!Number.isSafeInteger(paidAmount) || paidAmount !== payment.amount_vnd) {
      return { code: '04', message: 'Invalid amount' };
    }
    if (payment.status === 'paid') return { code: '02', message: 'Order already confirmed' };
    const responseCode = String(params.vnp_ResponseCode || '');
    const transactionStatus = String(params.vnp_TransactionStatus || '');
    const succeeded = responseCode === '00' && transactionStatus === '00';
    const fee = Math.floor(payment.amount_vnd * platformFee / 100);
    const result = await runTransaction(client, async (session) => {
      const options = session ? { session } : undefined;
      const currentPayment = await payments.findOne({ id: payment.id }, options);
      if (currentPayment?.status === 'paid') return { code: '02', message: 'Order already confirmed' };
      if (!currentPayment || currentPayment.status !== 'pending') {
        return { code: '01', message: 'Order is no longer pending' };
      }
      await payments.updateOne(
        { id: payment.id, status: 'pending' },
        {
          $set: {
            status: succeeded ? 'paid' : 'failed',
            response_code: responseCode,
            bank_txn_no: String(params.vnp_BankTranNo || ''),
            updated_at: nowIso(),
          },
        },
        options
      );
      if (!succeeded) return { code: '00', message: 'Payment declined' };

      const booking = await collection(db, 'bookings').findOne({ id: payment.booking_id }, options);
      if (!booking) throw new Error('Booking for payment not found');
      await collection(db, 'bookings').updateOne(
        { id: booking.id, deposit_status: 'unpaid' },
        { $set: { deposit_status: 'paid', status: 'upcoming' } },
        options
      );
      await collection(db, 'guide_earnings').insertOne({
        id: randomUUID(),
        payment_id: payment.id,
        guide_id: booking.guide_id,
        booking_id: booking.id,
        gross_amount_vnd: payment.amount_vnd,
        fee_amount_vnd: fee,
        net_amount_vnd: payment.amount_vnd - fee,
        created_at: nowIso(),
      }, options);
      return { code: '00', message: 'Confirmed' };
    });
    if (succeeded && result.code === '00' && io) {
      const booking = await findBooking(db, payment.booking_id);
      io.to(`guide:${booking.guide_id}`).emit('new_booking_request', {
        booking: {
          id: booking.id,
          touristId: { name: booking.traveler_name },
          totalAmount: booking.total_amount_vnd,
          currency: 'VND',
        },
      });
    }
    return result;
  };

  const paymentCallback = (isIpn) => asyncRoute(async (req, res) => {
    if (!env.VNPAY_HASH_SECRET || !verifyVnpayParams(req.query, env.VNPAY_HASH_SECRET)) {
      if (isIpn) return res.json({ RspCode: '97', Message: 'Invalid signature' });
      const target = new URL(env.FRONTEND_URL || 'http://localhost:3000');
      target.searchParams.set('payment', 'failed');
      target.searchParams.set('reason', 'invalid_signature');
      return res.redirect(target.toString());
    }
    const result = await settlePayment(req.query);
    if (isIpn) return res.json({ RspCode: result.code, Message: result.message });
    const target = new URL(env.FRONTEND_URL || 'http://localhost:3000');
    const paymentConfirmed = result.code === '02' ||
      (result.code === '00' && req.query.vnp_ResponseCode === '00' && req.query.vnp_TransactionStatus === '00');
    const payment = await collection(db, 'payments')
      .findOne({ txn_ref: String(req.query.vnp_TxnRef || '') });
    target.searchParams.set('payment', paymentConfirmed ? 'success' : 'failed');
    target.searchParams.set('bookingId', payment?.booking_id || '');
    return res.redirect(target.toString());
  });
  app.get('/api/v1/payments/vnpay/return', paymentCallback(false));
  app.get('/api/v1/payments/vnpay/ipn', paymentCallback(true));

  app.post('/api/v1/bookings/:bookingId/completion', authenticate, asyncRoute(async (req, res) => {
    const booking = await findBooking(db, req.params.bookingId);
    if (!booking || ![booking.traveler_id, booking.guide_id].includes(req.user.id)) {
      return res.status(404).json({ status: 'error', message: 'Booking not found' });
    }
    if (!['upcoming', 'in_progress', 'completed'].includes(booking.status)) {
      return res.status(409).json({ status: 'error', message: 'Only accepted bookings can be completed' });
    }
    if (booking.deposit_status !== 'paid') {
      return res.status(409).json({ status: 'error', message: 'The deposit must be confirmed before completion' });
    }
    const scheduledEnd = new Date(booking.start_at).getTime() + booking.hours * 60 * 60 * 1000;
    if (Date.now() < scheduledEnd) {
      return res.status(409).json({ status: 'error', message: 'Completion can only be confirmed after the scheduled trip ends' });
    }
    const isTraveler = req.user.id === booking.traveler_id;
    const update = isTraveler
      ? { traveler_completed: true }
      : { guide_completed: true };
    if ((isTraveler && booking.guide_completed) || (!isTraveler && booking.traveler_completed)) {
      update.status = 'completed';
    }
    await collection(db, 'bookings').updateOne({ id: booking.id }, { $set: update });
    return res.json({
      data: await bookingResponse(db, await findBooking(db, booking.id)),
    });
  }));

  app.get('/api/v1/bookings', authenticate, asyncRoute(async (req, res) => {
    const participantField = req.user.role === 'guide' ? 'guide_id' : 'traveler_id';
    const rows = await collection(db, 'bookings')
      .find({ [participantField]: req.user.id })
      .sort({ start_at: -1 })
      .toArray();
    const bookings = await Promise.all(rows.map(async ({ id }) => (
      bookingResponse(db, await findBooking(db, id))
    )));
    return res.json({ data: { bookings } });
  }));

  app.post('/api/v1/bookings/:bookingId/reviews', authenticate, asyncRoute(async (req, res) => {
    const booking = await findBooking(db, req.params.bookingId);
    if (!booking || ![booking.traveler_id, booking.guide_id].includes(req.user.id)) {
      return res.status(404).json({ status: 'error', message: 'Booking not found' });
    }
    if (booking.status !== 'completed') {
      return res.status(409).json({ status: 'error', message: 'Both sides must confirm completion before reviews are available' });
    }
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 2000) {
      return res.status(400).json({ status: 'error', message: 'Rating must be 1-5 and comment must be under 2000 characters' });
    }
    const revieweeId = req.user.id === booking.traveler_id ? booking.guide_id : booking.traveler_id;
    try {
      await collection(db, 'reviews').insertOne({
        id: randomUUID(),
        booking_id: booking.id,
        reviewer_id: req.user.id,
        reviewee_id: revieweeId,
        rating,
        comment,
        created_at: nowIso(),
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ status: 'error', message: 'You have already reviewed this booking' });
      }
      throw error;
    }
    return res.status(201).json({
      data: await bookingResponse(db, await findBooking(db, booking.id)),
    });
  }));

  app.get('/api/v1/chats/:guideId/messages', authenticate, asyncRoute(async (req, res) => {
    const guide = await collection(db, 'guides').findOne({ user_id: req.params.guideId });
    if (!guide) return res.status(404).json({ status: 'error', message: 'Guide not found' });
    if (req.user.role === 'guide' && req.user.id !== guide.user_id) {
      return res.status(403).json({ status: 'error', message: 'You can only open your own guide inbox' });
    }
    const travelerId = req.user.role === 'traveler' ? req.user.id : String(req.query.travelerId || '');
    if (req.user.role === 'guide' && !await collection(db, 'users').findOne({ id: travelerId, role: 'traveler' })) {
      return res.status(400).json({ status: 'error', message: 'A valid travelerId is required for guide inboxes' });
    }
    const messages = await collection(db, 'chat_messages')
      .find({ guide_id: guide.user_id, traveler_id: travelerId })
      .sort({ created_at: -1 })
      .limit(100)
      .toArray();
    const mappedMessages = await Promise.all(messages.reverse().map(async (message) => {
      const sender = await collection(db, 'users').findOne({ id: message.sender_id });
      return {
        id: message.id,
        senderId: message.sender_id,
        senderName: sender?.name || '',
        role: message.sender_id === guide.user_id ? 'guide' : 'traveler',
        kind: message.kind,
        content: message.content,
        coords: message.latitude === null ? null : {
          latitude: message.latitude,
          longitude: message.longitude,
        },
        offer: message.kind === 'offer' ? {
          amountVnd: message.amount_vnd,
          startDate: message.start_at,
          hours: message.hours,
          status: message.offer_status,
          bookingId: message.booking_id || null,
        } : null,
        mapsUrl: message.latitude === null
          ? null
          : `https://www.google.com/maps?q=${message.latitude},${message.longitude}`,
        timestamp: message.created_at,
      };
    }));
    return res.json({ data: { messages: mappedMessages } });
  }));

  app.get('/api/v1/chats', authenticate, requireRole('guide'), asyncRoute(async (req, res) => {
    const messages = await collection(db, 'chat_messages')
      .find({ guide_id: req.user.id })
      .sort({ created_at: -1 })
      .toArray();
    const latestByTraveler = new Map();
    for (const message of messages) {
      if (!latestByTraveler.has(message.traveler_id)) {
        latestByTraveler.set(message.traveler_id, message);
      }
    }
    const threads = await Promise.all(Array.from(latestByTraveler, async ([travelerId, message]) => {
      const traveler = await collection(db, 'users').findOne({ id: travelerId });
      return {
        travelerId,
        travelerName: traveler?.name || '',
        lastMessageId: message.id,
        lastMessageAt: message.created_at,
      };
    }));
    return res.json({ data: { threads } });
  }));

  app.post('/api/v1/chats/:guideId/messages', authenticate, asyncRoute(async (req, res) => {
    const guide = await collection(db, 'guides').findOne({ user_id: req.params.guideId });
    if (!guide) return res.status(404).json({ status: 'error', message: 'Guide not found' });
    const travelerId = req.user.role === 'traveler' ? req.user.id : String(req.body?.travelerId || '');
    if (req.user.role === 'guide' && req.user.id !== guide.user_id) {
      return res.status(403).json({ status: 'error', message: 'You can only reply from your own guide account' });
    }
    if (req.user.role === 'guide' && !await collection(db, 'users').findOne({ id: travelerId, role: 'traveler' })) {
      return res.status(400).json({ status: 'error', message: 'A valid travelerId is required' });
    }
    const kind = ['location', 'offer'].includes(req.body?.kind) ? req.body.kind : 'text';
    const amountVnd = Number(req.body?.amountVnd);
    const offerStart = new Date(req.body?.startDate);
    const offerHours = Number(req.body?.hours);
    const content = String(req.body?.content || (
      kind === 'offer'
        ? `Đề xuất ${new Intl.NumberFormat('vi-VN').format(amountVnd)}₫/giờ cho ${offerHours} giờ`
        : ''
    )).trim();
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    if (!content || content.length > 2000) {
      return res.status(400).json({ status: 'error', message: 'Message must contain 1-2000 characters' });
    }
    if (kind === 'location' && (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)) {
      return res.status(400).json({ status: 'error', message: 'Valid latitude and longitude are required' });
    }
    if (kind === 'offer' &&
        (!Number.isSafeInteger(amountVnd) || amountVnd < 50000 || amountVnd > 10000000 ||
         Number.isNaN(offerStart.getTime()) || offerStart.getTime() < Date.now() ||
         !Number.isInteger(offerHours) || offerHours < 1 || offerHours > 24)) {
      return res.status(400).json({
        status: 'error',
        message: 'A price between 50,000 and 10,000,000 VND/hour, future date, and 1-24 hours are required',
      });
    }
    const message = {
      id: randomUUID(),
      traveler_id: travelerId,
      guide_id: guide.user_id,
      sender_id: req.user.id,
      kind,
      content,
      latitude: kind === 'location' ? latitude : null,
      longitude: kind === 'location' ? longitude : null,
      amount_vnd: kind === 'offer' ? amountVnd : null,
      start_at: kind === 'offer' ? offerStart.toISOString() : null,
      hours: kind === 'offer' ? offerHours : null,
      offer_status: kind === 'offer' ? 'open' : null,
      created_at: nowIso(),
    };
    await collection(db, 'chat_messages').insertOne(message);
    return res.status(201).json({
      data: {
        ...message,
        sender_name: req.user.name,
        offer: kind === 'offer' ? {
          amountVnd,
          startDate: offerStart.toISOString(),
          hours: offerHours,
          status: 'open',
          bookingId: null,
        } : null,
      },
    });
  }));

  app.post('/api/v1/chats/:guideId/offers/:messageId/accept', authenticate, asyncRoute(async (req, res) => {
    const guide = await collection(db, 'guides').findOne({ user_id: req.params.guideId });
    const offer = await collection(db, 'chat_messages').findOne({
      id: req.params.messageId,
      guide_id: req.params.guideId,
      kind: 'offer',
    });
    if (!guide || !offer || offer.sender_id === req.user.id ||
        ![offer.guide_id, offer.traveler_id].includes(req.user.id)) {
      return res.status(404).json({ status: 'error', message: 'Negotiation offer not found' });
    }
    if ((req.user.role === 'guide' && req.user.id !== offer.guide_id) ||
        (req.user.role === 'traveler' && req.user.id !== offer.traveler_id)) {
      return res.status(403).json({ status: 'error', message: 'You cannot accept this offer' });
    }
    if (offer.offer_status !== 'open' || offer.booking_id) {
      return res.status(409).json({ status: 'error', message: 'This offer has already been accepted or closed' });
    }
    const phone = String(req.body?.phone || '').trim();
    if (!/^[+()\d\s-]{8,20}$/.test(phone)) {
      return res.status(400).json({ status: 'error', message: 'A valid contact phone number is required' });
    }
    const start = new Date(offer.start_at);
    if (start.getTime() < Date.now()) {
      return res.status(409).json({ status: 'error', message: 'The offered date has passed' });
    }
    const availability = await collection(db, 'guide_availability').findOne({
      guide_id: offer.guide_id,
      date: vietnamDateKey(start),
      status: 'available',
    });
    if (!availability) {
      return res.status(409).json({ status: 'error', message: 'The guide is no longer available on the offered date' });
    }
    const end = start.getTime() + offer.hours * 60 * 60 * 1000;
    const bookings = await collection(db, 'bookings').find({ guide_id: offer.guide_id }).toArray();
    if (bookings.some((booking) => (
      ['pending', 'awaiting_deposit', 'upcoming', 'in_progress'].includes(booking.status) &&
      start.getTime() < new Date(booking.start_at).getTime() + booking.hours * 60 * 60 * 1000 &&
      end > new Date(booking.start_at).getTime()
    ))) {
      return res.status(409).json({ status: 'error', message: 'This offer overlaps another guide booking' });
    }
    const bookingId = randomUUID();
    const booking = {
      id: bookingId,
      traveler_id: offer.traveler_id,
      guide_id: offer.guide_id,
      phone,
      start_at: start.toISOString(),
      hours: offer.hours,
      hourly_rate_vnd: offer.amount_vnd,
      total_amount_vnd: offer.amount_vnd * offer.hours,
      deposit_amount_vnd: Math.ceil(offer.amount_vnd * offer.hours / 2),
      deposit_status: 'unpaid',
      balance_status: 'unpaid',
      status: 'awaiting_deposit',
      traveler_completed: false,
      guide_completed: false,
      created_at: nowIso(),
      offer_id: offer.id,
    };
    const accepted = await runTransaction(client, async (session) => {
      const options = session ? { session } : undefined;
      const result = await collection(db, 'chat_messages').updateOne(
        { id: offer.id, offer_status: 'open' },
        { $set: { offer_status: 'accepted', booking_id: bookingId, accepted_at: nowIso() } },
        options
      );
      if (!result.modifiedCount) return false;
      await collection(db, 'bookings').insertOne(booking, options);
      return true;
    });
    if (!accepted) return res.status(409).json({ status: 'error', message: 'This offer has already been accepted' });
    return res.status(201).json({
      data: { booking: await bookingResponse(db, await findBooking(db, bookingId)) },
    });
  }));

  app.use((req, res) => res.status(404).json({ status: 'error', message: 'API route not found' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number.isInteger(error.status) ? error.status : 500;
    if (status >= 500) console.error('API request failed:', error);
    return res.status(status).json({
      status: 'error',
      message: status >= 500 ? 'Internal server error' : error.message,
    });
  });

  return app;
}
