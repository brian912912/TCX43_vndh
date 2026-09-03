const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, default: 'traveler', enum: ['traveler', 'guide'] },
  otp: { type: String },
  otpExpiresAt: { type: Date },
  isVerified: { type: Boolean, default: false },
  // Guide Declaration & Profile Fields
  nickname: { type: String, default: '' },
  city: { type: String, default: '' },
  bioQuote: { type: String, default: '' },
  aboutMe: { type: String, default: '' },
  hourlyRate: { type: Number, default: 25 },
  depositRate: { type: Number, default: 30 }, // percentage: 0, 20, 30, 50
  cancellationPolicy: { type: String, default: 'moderate', enum: ['flexible', 'moderate', 'strict'] },
  certificates: [{
    title: { type: String, required: true },
    issuer: { type: String, default: '' },
    year: { type: String, default: '' },
    licenseNo: { type: String, default: '' },
  }],
  languages: [{
    name: { type: String, required: true },
    level: { type: String, default: 'Native' },
  }],
  specialties: [{ type: String }],
  gallery: [{ type: String }],
  bankDetails: {
    bankName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    accountHolder: { type: String, default: '' },
    branch: { type: String, default: '' },
  },
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.getSignedJwtToken = function () {
  return jwt.sign({ id: this._id, email: this.email, role: this.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
};

module.exports = mongoose.model('User', userSchema);
