import { MongoClient } from 'mongodb';

const indexes = {
  users: [
    [{ id: 1 }, { unique: true }],
    [{ email: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } }],
  ],
  guides: [[{ user_id: 1 }, { unique: true }]],
  bookings: [
    [{ id: 1 }, { unique: true }],
    [{ guide_id: 1, status: 1, start_at: 1 }],
    [{ traveler_id: 1, created_at: -1 }],
  ],
  payments: [
    [{ id: 1 }, { unique: true }],
    [{ txn_ref: 1 }, { unique: true }],
    [{ booking_id: 1, type: 1, status: 1 }],
  ],
  otp_pending: [
    [{ email: 1 }, { unique: true }],
    [{ expires_at: 1 }, { expireAfterSeconds: 0 }],
  ],
  guide_earnings: [
    [{ id: 1 }, { unique: true }],
    [{ payment_id: 1 }, { unique: true }],
    [{ guide_id: 1, created_at: -1 }],
  ],
  chat_messages: [[{ guide_id: 1, traveler_id: 1, created_at: -1 }]],
  ai_chat_messages: [[{ session_id: 1, created_at: 1 }]],
  reviews: [
    [{ booking_id: 1, reviewer_id: 1 }, { unique: true }],
    [{ reviewee_id: 1 }],
  ],
  guide_availability: [[{ guide_id: 1, date: 1 }, { unique: true }]],
};

export async function connectDatabase(uri, databaseName = 'global_friend') {
  if (!uri) {
    throw new Error('MONGODB_URI is required. Add your MongoDB Atlas connection string to backend/.env.');
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  try {
    await client.connect();
    const db = client.db(databaseName);
    await Promise.all(Object.entries(indexes).map(([name, collectionIndexes]) => (
      Promise.all(collectionIndexes.map(([keys, options]) => db.collection(name).createIndex(keys, options)))
    )));
    await db.command({ ping: 1 });
    return { client, db };
  } catch (error) {
    await client.close().catch(() => {});
    throw new Error(
      'MongoDB connection failed. Check MONGODB_URI and the Atlas Network Access IP allowlist.',
      { cause: error }
    );
  }
}
