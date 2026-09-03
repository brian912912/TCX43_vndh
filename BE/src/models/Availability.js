const mongoose = require('mongoose');

const availabilitySchema = new mongoose.Schema({
  guideId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  date: {
    type: String, // Format: YYYY-MM-DD
    required: true,
  },
  status: {
    type: String,
    enum: ['available', 'unavailable'],
    default: 'available',
  },
}, { timestamps: true });

// Compound index to ensure uniqueness per guide per date
availabilitySchema.index({ guideId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Availability', availabilitySchema);
