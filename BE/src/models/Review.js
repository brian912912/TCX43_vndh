const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  revieweeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // 'customer' means a traveler reviewing a guide, 'guide' means a guide reviewing a traveler
  type: { type: String, enum: ['customer', 'guide'], required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String },
  attachmentUrl: { type: String },
  approved: { type: Boolean, default: true }, // moderation flag
}, { timestamps: true });

module.exports = mongoose.model('Review', reviewSchema);
