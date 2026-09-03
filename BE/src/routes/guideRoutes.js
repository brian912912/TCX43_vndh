const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getAvailability,
  toggleAvailability,
  getDashboardStats,
  getBookings,
  updateBookingStatus,
  updateGuideProfile,
  updateBankDetails,
  updateDepositSettings
} = require('../controllers/guideController');

// All guide endpoints require authentication
router.use(protect);

router.get('/availability', getAvailability);
router.post('/availability/toggle', toggleAvailability);
router.get('/dashboard/stats', getDashboardStats);
router.get('/bookings', getBookings);
router.patch('/bookings/:id/status', updateBookingStatus);
router.put('/profile/me', updateGuideProfile);
router.put('/wallet/bank-details', updateBankDetails);
router.put('/settings/deposit', updateDepositSettings);

module.exports = router;
