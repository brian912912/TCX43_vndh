import axios from 'axios';

// Create axios instance with base configuration
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5003/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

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
  return response.data;
};

export const updateGuideProfile = async (profileData) => {
  const response = await api.put('/v1/guides/profile/me', profileData);
  return response.data;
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
