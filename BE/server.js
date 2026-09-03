const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const authRoutes = require('./src/routes/authRoutes');
const chatRoutes = require('./src/routes/chatRoutes');
const guideRoutes = require('./src/routes/guideRoutes');
const guideProfileRoutes = require('./src/api/guideProfileApi');
const reviewRoutes = require('./src/api/reviewApi');
const connectDB = require('./src/config/db');
const app = express();
const PORT = process.env.PORT || 5003;

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'global-friend-be' });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'global-friend-be' });
});

// Register API routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/v1/guides', guideRoutes);
app.use('/api/v1/guides/profile', guideProfileRoutes);
app.use('/api/v1/reviews', reviewRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({ message: err.message || 'Internal Server Error' });
});

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      console.log('Gemini API key loaded successfully.');
    }
  });
});
