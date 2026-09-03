const Availability = require('../models/Availability');

// GET /api/v1/guides/availability
const getAvailability = async (req, res) => {
  try {
    const guideId = req.user?.id;
    const { month, year } = req.query;

    let query = {};
    if (guideId) {
      query.guideId = guideId;
    }

    if (month && year) {
      const monthStr = String(month).padStart(2, '0');
      const prefix = `${year}-${monthStr}`;
      query.date = { $regex: `^${prefix}` };
    }

    const records = await Availability.find(query);
    return res.status(200).json({
      status: 'success',
      data: {
        availability: records.map(r => ({
          id: r._id,
          date: r.date,
          status: r.status,
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching availability:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to fetch availability' });
  }
};

// POST /api/v1/guides/availability/toggle
const toggleAvailability = async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) {
      return res.status(401).json({ status: 'error', message: 'User ID missing' });
    }

    const { dates } = req.body; // array of { date: 'YYYY-MM-DD', status: 'available'|'unavailable' }
    if (!Array.isArray(dates)) {
      return res.status(400).json({ status: 'error', message: 'Dates array is required' });
    }

    const bulkOps = dates.map(item => ({
      updateOne: {
        filter: { guideId, date: item.date },
        update: { $set: { status: item.status } },
        upsert: true
      }
    }));

    if (bulkOps.length > 0) {
      await Availability.bulkWrite(bulkOps);
    }

    return res.status(200).json({
      status: 'success',
      message: 'Availability updated successfully'
    });
  } catch (error) {
    console.error('Error toggling availability:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update availability' });
  }
};

// GET /api/v1/guides/dashboard/stats
const getDashboardStats = async (req, res) => {
  try {
    return res.status(200).json({
      status: 'success',
      data: {
        newRequestsCount: 3,
        weeklyEarnings: {
          current: 450,
          diffPercentage: 12.5
        },
        averageRating: 4.9,
        reviewsCount: 28,
        trustScore: 98,
        verificationStatus: 'Verified Guide'
      }
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Failed to fetch dashboard stats' });
  }
};

// GET /api/v1/guides/bookings
const getBookings = async (req, res) => {
  try {
    return res.status(200).json({
      status: 'success',
      data: {
        bookings: [
          {
            _id: 'b65432187654',
            touristId: { name: 'Sarah Jenkins' },
            startDate: new Date().toISOString(),
            endDate: new Date(Date.now() + 3600000 * 4).toISOString(),
            totalAmount: 120,
            currency: '$',
            status: 'pending'
          },
          {
            _id: 'b98765432109',
            touristId: { name: 'Kenji Sato' },
            startDate: new Date(Date.now() + 86400000 * 2).toISOString(),
            endDate: new Date(Date.now() + 86400000 * 2 + 3600000 * 6).toISOString(),
            totalAmount: 180,
            currency: '$',
            status: 'upcoming'
          }
        ]
      }
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Failed to fetch bookings' });
  }
};

// PATCH /api/v1/guides/bookings/:id/status
const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    return res.status(200).json({
      status: 'success',
      message: `Booking ${id} updated to ${status}`
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Failed to update booking status' });
  }
};

// PUT /api/v1/guides/profile/me
const updateGuideProfile = async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) return res.status(401).json({ status: 'error', message: 'User ID missing' });

    const User = require('../models/User');
    const user = await User.findByIdAndUpdate(guideId, req.body, { new: true });
    return res.status(200).json({ status: 'success', data: user });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

// PUT /api/v1/guides/wallet/bank-details
const updateBankDetails = async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) return res.status(401).json({ status: 'error', message: 'User ID missing' });

    const User = require('../models/User');
    const user = await User.findByIdAndUpdate(guideId, { bankDetails: req.body }, { new: true });
    return res.status(200).json({ status: 'success', data: user.bankDetails });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

// PUT /api/v1/guides/settings/deposit
const updateDepositSettings = async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) return res.status(401).json({ status: 'error', message: 'User ID missing' });

    const { depositRate, cancellationPolicy } = req.body;
    const User = require('../models/User');
    const user = await User.findByIdAndUpdate(guideId, { depositRate, cancellationPolicy }, { new: true });
    return res.status(200).json({ status: 'success', data: { depositRate: user.depositRate, cancellationPolicy: user.cancellationPolicy } });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

// GET /api/v1/guides/profile/me
const getGuideProfile = async (req, res) => {
  try {
    const guideId = req.user?.id;
    if (!guideId) return res.status(401).json({ status: 'error', message: 'User ID missing' });
    const User = require('../models/User');
    const user = await User.findById(guideId).select('-password -otp -otpExpiresAt');
    return res.status(200).json({ status: 'success', data: user });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

module.exports = {
  getAvailability,
  toggleAvailability,
  getDashboardStats,
  getBookings,
  updateBookingStatus,
  updateGuideProfile,
  updateBankDetails,
  updateDepositSettings,
  getGuideProfile
};
