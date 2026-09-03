// src/api/guideProfileApi.js
// Express router for guide profile CRUD operations (get, update)

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const GuideProfile = require('../models/GuideProfile');
const User = require('../models/User');

// Apply authentication middleware to all routes
router.use(protect);

// GET /api/v1/guides/profile/me – fetch the detailed profile of the logged‑in guide
router.get('/me', async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) return res.status(401).json({ status: 'error', message: 'User ID missing' });

    const profile = await GuideProfile.findOne({ userId: guideId }).lean();
    if (!profile) {
      // If no extended profile exists, create a blank one linked to the user
      const newProfile = await GuideProfile.create({ userId: guideId, qualifications: [], languages: [], photos: [], interests: [] });
      return res.status(200).json({ status: 'success', data: newProfile });
    }
    return res.status(200).json({ status: 'success', data: profile });
  } catch (error) {
    console.error('Error fetching guide profile:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to fetch guide profile' });
  }
});

// PUT /api/v1/guides/profile/me – update profile fields (qualifications, languages, photos, interests, bankDetails, depositSettings)
router.put('/me', async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) return res.status(401).json({ status: 'error', message: 'User ID missing' });
    const updates = req.body; // Expected shape matches GuideProfile schema
    const updated = await GuideProfile.findOneAndUpdate({ userId: guideId }, updates, { new: true, upsert: true, setDefaultsOnInsert: true });
    return res.status(200).json({ status: 'success', data: updated });
  } catch (error) {
    console.error('Error updating guide profile:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update guide profile' });
  }
});

module.exports = router;
