const Review = require('../models/Review');
const mongoose = require('mongoose');

// Create a new review
exports.createReview = async (req, res) => {
  try {
    const review = await Review.create(req.body);
    res.status(201).json(review);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Get reviews for a specific user (guide or customer)
exports.getReviewsByUser = async (req, res) => {
  const { userId } = req.params;
  try {
    const reviews = await Review.find({ revieweeId: userId, approved: true })
      .populate('reviewerId', 'fullName avatar');
    res.json(reviews);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get aggregated rating for a user
exports.getRatingSummary = async (req, res) => {
  const { userId } = req.params;
  try {
    const result = await Review.aggregate([
      { $match: { revieweeId: mongoose.Types.ObjectId(userId), approved: true } },
      { $group: { _id: '$revieweeId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
    ]);
    res.json(result[0] || { avgRating: 0, count: 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
