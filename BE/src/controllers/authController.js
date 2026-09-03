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

  // If the account exists and is already verified, block registration
  if (existingUser && existingUser.isVerified) {
    return res.status(409).json({ message: 'Email already exists.' });
  }

  const otp = crypto.randomInt(100000, 999999).toString();
  const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

  let user;
  if (existingUser && !existingUser.isVerified) {
    // User exists but never verified — refresh OTP and resend email
    existingUser.otp = otp;
    existingUser.otpExpiresAt = otpExpiresAt;
    existingUser.password = password; // update password in case they changed it
    existingUser.name = name || fullName || existingUser.name;
    existingUser.role = normalizeRole(role);
    user = await existingUser.save();
  } else {
    user = await User.create({
      name: name || fullName || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      password,
      role: normalizeRole(role),
      otp,
      otpExpiresAt,
      isVerified: false,
    });
  }

  let emailSent = false;
  try {
    console.log(`[OTP] Sending OTP to: ${normalizedEmail}`);
    await sendOtpEmail({ email: normalizedEmail, otp });
    emailSent = true;
    console.log(`[OTP] Successfully sent to: ${normalizedEmail}`);
  } catch (emailError) {
    console.error('Failed to send OTP email:', emailError.message);
  }

  return res.status(200).json({
    message: emailSent
      ? 'Registration successful. OTP sent to email.'
      : 'Registration successful, but failed to send OTP email. Please try resending.',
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

  // Guard: if stored password is not a valid bcrypt hash, reject safely
  if (!user.password || !user.password.startsWith('$2')) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  let isMatch = false;
  try {
    isMatch = await user.comparePassword(password);
  } catch (err) {
    console.error('Password comparison error:', err);
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  if (!user.isVerified) {
    return res.status(403).json({ message: 'Account not verified. Please check your email for the OTP.' });
  }

  const token = user.getSignedJwtToken();
  return res.status(200).json({
    token,
    user: createUserPayload(user),
    message: 'Login successful.',
  });
};

module.exports = { register, login, verifyOTP };
