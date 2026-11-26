import axios from 'axios';

const apiBaseURL = (process.env.REACT_APP_API_URL || 'http://localhost:5003/api').replace(/\/+$/, '');
const apiOrigin = new URL(apiBaseURL).origin;
const resolveApiAsset = (value) => (
  typeof value === 'string' && value.startsWith('/api/')
    ? `${apiOrigin}${value}`
    : value
);
const apiConfig = {
  baseURL: apiBaseURL,
  headers: {
    'Content-Type': 'application/json',
  },
};

// Keep public requests independent of authentication and auth-error redirects.
const publicApi = axios.create(apiConfig);
const api = axios.create(apiConfig);

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('tcx43_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const { response } = error;
    
    if (response) {
      const { status, data } = response;
      
      switch (status) {
        case 401:
          // Token expired or invalid
          localStorage.removeItem('tcx43_token');
          localStorage.removeItem('tcx43_user');
          window.location.href = '/';
          break;
        case 403:
          // Forbidden - user doesn't have permission
          console.error('Access forbidden:', data?.message || 'You do not have permission to perform this action');
          break;
        case 404:
          // Resource not found
          console.error('Resource not found:', data?.message || 'The requested resource was not found');
          break;
        case 500:
          // Internal server error
          console.error('Server error:', data?.message || 'Something went wrong on the server');
          break;
        default:
          // Other errors
          console.error('API error:', data?.message || error.message);
      }
      
      // Return a consistent error object
      return Promise.reject({
        status: data?.status || 'error',
        message: data?.message || error.message || 'An error occurred',
        statusCode: status,
      });
    } else if (error.request) {
      // Request was made but no response received
      console.error('Network error: No response received');
      return Promise.reject({
        status: 'error',
        message: 'Network error. Please check your connection.',
      });
    } else {
      // Something happened in setting up the request
      console.error('Request error:', error.message);
      return Promise.reject({
        status: 'error',
        message: error.message || 'Failed to make request',
      });
    }
  }
);

export const getPublicGuides = async () => {
  const response = await publicApi.get('/v1/guides');
  const payload = response.data;
  const guides = Array.isArray(payload)
    ? payload
    : payload?.data?.guides || payload?.guides || payload?.data;

  if (!Array.isArray(guides)) {
    throw new Error('Invalid guides response: expected an array of guides');
  }

  return guides.map((guide) => ({ ...guide, avatar: resolveApiAsset(guide.avatar) }));
};

export const getAiChatHistory = async (sessionId) => {
  try {
    const response = await publicApi.get(`/v1/ai/chat/${encodeURIComponent(sessionId)}`);
    return response.data.data.messages;
  } catch (error) {
    throw new Error(error.response?.data?.message || error.message);
  }
};

export const sendAiChatMessage = async (sessionId, message) => {
  try {
    const response = await publicApi.post('/v1/ai/chat', { sessionId, message });
    return response.data.data;
  } catch (error) {
    throw new Error(error.response?.data?.message || error.message);
  }
};

export const clearAiChatHistory = async (sessionId) => {
  try {
    await publicApi.delete(`/v1/ai/chat/${encodeURIComponent(sessionId)}`);
  } catch (error) {
    throw new Error(error.response?.data?.message || error.message);
  }
};

export const createBooking = async (booking) => {
  const response = await api.post('/v1/bookings', booking);
  return response.data.data;
};

export const createDepositPayment = async (bookingId) => {
  const response = await api.post(`/v1/bookings/${bookingId}/deposit`);
  return response.data.data;
};

export const createBalancePayment = async (bookingId) => {
  const response = await api.post(`/v1/bookings/${bookingId}/balance`);
  return response.data.data;
};

export const claimManualPayment = async (paymentId) => {
  const response = await api.post(`/v1/payments/${paymentId}/claim`);
  return response.data.data;
};

export const getBooking = async (bookingId) => {
  const response = await api.get(`/v1/bookings/${bookingId}`);
  return response.data.data;
};

export const getMyBookings = async () => {
  const response = await api.get('/v1/bookings');
  return response.data.data.bookings;
};

export const confirmBookingCompletion = async (bookingId) => {
  const response = await api.post(`/v1/bookings/${bookingId}/completion`);
  return response.data.data;
};

export const submitBookingReview = async (bookingId, review) => {
  const response = await api.post(`/v1/bookings/${bookingId}/reviews`, review);
  return response.data.data;
};

export const getChatThreads = async () => {
  const response = await api.get('/v1/chats');
  return response.data.data.threads;
};

export const getDirectMessages = async (guideId, travelerId) => {
  const response = await api.get(`/v1/chats/${guideId}/messages`, {
    params: travelerId ? { travelerId } : undefined,
  });
  return response.data.data.messages;
};

export const sendDirectMessage = async (guideId, message, travelerId) => {
  const response = await api.post(`/v1/chats/${guideId}/messages`, {
    ...message,
    ...(travelerId ? { travelerId } : {}),
  });
  return response.data.data;
};

export const acceptDirectOffer = async (guideId, messageId, phone) => {
  const response = await api.post(
    `/v1/chats/${encodeURIComponent(guideId)}/offers/${encodeURIComponent(messageId)}/accept`,
    { phone }
  );
  return response.data.data.booking;
};

export const getGuideWalletSummary = async () => {
  const response = await api.get('/v1/guides/wallet/summary');
  return response.data.data;
};

// Dashboard API
export const getDashboardStats = async () => {
  const response = await api.get('/v1/guides/dashboard/stats');
  return response.data;
};

// Availability API
export const getAvailability = async (month, year) => {
  const response = await api.get('/v1/guides/availability', {
    params: { month, year },
  });
  return response.data;
};

export const toggleAvailability = async (dates) => {
  const response = await api.post('/v1/guides/availability/toggle', { dates });
  return response.data;
};

// Booking API
export const getBookings = async (status, page = 1, limit = 10) => {
  const response = await api.get('/v1/guides/bookings', {
    params: { status, page, limit },
  });
  return response.data;
};

export const updateBookingStatus = async (bookingId, status) => {
  const response = await api.patch(`/v1/guides/bookings/${bookingId}/status`, {
    status,
  });
  return response.data;
};

// Profile API
export const getGuideProfile = async () => {
  const response = await api.get('/v1/guides/profile/me');
  const payload = response.data.data;
  return {
    ...payload,
    profile: { ...payload.profile, avatar: resolveApiAsset(payload.profile.avatar) },
  };
};

export const updateGuideProfile = async (profileData) => {
  const response = await api.put('/v1/guides/profile/me', profileData);
  return response.data;
};

export const uploadGuideAvatar = async (image) => {
  const response = await api.post('/v1/guides/profile/avatar', image, {
    headers: { 'Content-Type': image.type },
  });
  return { ...response.data.data, avatar: resolveApiAsset(response.data.data.avatar) };
};

export const getPublicGuideAvailability = async (guideId, month, year) => {
  const response = await publicApi.get(`/v1/guides/${encodeURIComponent(guideId)}/availability`, {
    params: { month, year },
  });
  return response.data.data.dates;
};

export const getAdminPendingPayments = async () => {
  const response = await api.get('/v1/admin/payments/pending');
  return response.data.data;
};

export const reviewAdminPayment = async (paymentId, action, note = '') => {
  const response = await api.post(`/v1/admin/payments/${paymentId}/review`, { action, note });
  return response.data.data;
};

export const submitKYC = async (formData) => {
  const response = await api.post('/v1/guides/profile/kyc', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

// Wallet API
export const getWalletSummary = async () => {
  const response = await api.get('/v1/guides/wallet/summary');
  return response.data;
};

export const requestPayout = async (amount) => {
  const response = await api.post('/v1/guides/wallet/payout', { amount });
  return response.data;
};

export const updateBankDetails = async (bankDetails) => {
  const response = await api.put('/v1/guides/wallet/bank-details', bankDetails);
  return response.data;
};

export default api;
