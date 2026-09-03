// src/models/GuideProfile.js
// Separate model for detailed guide profile information.
// It references the User model via userId.

const mongoose = require('mongoose');

const guideProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  qualifications: [
    {
      title: { type: String, required: true },
      institution: { type: String },
      year: { type: Number },
    },
  ],
  languages: [
    {
      name: { type: String, required: true },
      proficiency: { type: String, enum: ['Basic', 'Conversational', 'Fluent', 'Native'], default: 'Native' },
    },
  ],
  photos: [
    {
      url: { type: String, required: true },
      isPrimary: { type: Boolean, default: false },
    },
  ],
  interests: [String],
  bankDetails: {
    bankName: { type: String },
    accountNumber: { type: String },
    accountHolder: { type: String },
    branch: { type: String },
  },
  certificates: [
    {
      url: { type: String, required: true },
      title: { type: String }
    }
  ],
  depositSettings: {
    depositRate: { type: Number, default: 30 }, // percentage
    cancellationPolicy: { type: String, enum: ['flexible', 'moderate', 'strict'], default: 'moderate' },
  },
}, { timestamps: true });

module.exports = mongoose.model('GuideProfile', guideProfileSchema);
