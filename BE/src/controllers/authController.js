const crypto = require('crypto');
const User = require('../models/User');
const { sendOtpEmail } = require('../utils/emailService');

const normalizeRole = (role) => {
  const value = String(role || 'traveler').trim().toLowerCase();
  if (value === 'guide' || value === 'tour guide' || value === 'tourguide') {
    return 'guide';
  }
  return 'traveler';
};

const createUserPayload = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
});

const register = async (req, res) => {
  const { email, password, role, name, fullName } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({ message: 'Email already exists.' });
  }

  const otp = crypto.randomInt(100000, 999999).toString();
  const user = await User.create({
    name: name || fullName || normalizedEmail.split('@')[0],
    email: normalizedEmail,
    password,
    role: normalizeRole(role),
    otp,
    otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    isVerified: false,
  });

  try {
    await sendOtpEmail({ email: normalizedEmail, otp });
  } catch (emailError) {
    console.error('Failed to send OTP email:', emailError);
  }

  return res.status(200).json({
    message: 'Registration successful. OTP sent to email.',
    otp,
    user: createUserPayload(user),
  });
};

const verifyOTP = async (req, res) => {
  const { email, otp } = req.body || {};

  if (!email || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  if (user.otp !== String(otp) || !user.otpExpiresAt || new Date(user.otpExpiresAt) < new Date()) {
    return res.status(400).json({ message: 'Invalid or expired OTP.' });
  }

  user.isVerified = true;
  user.otp = undefined;
  user.otpExpiresAt = undefined;
  await user.save();

  const token = user.getSignedJwtToken();

  return res.status(200).json({
    token,
    user: createUserPayload(user),
    message: 'Account verified successfully.',
  });
};

const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const token = user.getSignedJwtToken();
  return res.status(200).json({
    token,
    user: createUserPayload(user),
    message: 'Login successful.',
  });
};

module.exports = { register, login, verifyOTP };
