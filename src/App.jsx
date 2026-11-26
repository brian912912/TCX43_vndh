import { useState, useEffect, useCallback } from 'react';
import { Search, Calendar, Sparkles, X } from 'lucide-react';
import { translations } from './translations';
import Navbar from './navbar';
import Hero from './hero';
import Footer from './footer';
import AuthModal from './authmodel';
import BookingModal from './bookingmodel';
import GuideCard from './guidecart';
import TourguideDashboard from './tourguideDashboard';
import TourGuideDashboardInternal from './TourGuideDashboardInternal';
import AdminPaymentReview from './AdminPaymentReview';
import Chatbox from './chatbox';
import DirectChatPanel from './directChatPanel';
import BookingWorkspace from './BookingWorkspace';
import {
  createBooking,
  getBooking,
  getPublicGuides,
} from './services/api';

const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5003/api').replace(/\/+$/, '');
const normalizeSearch = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .replace(/Đ/g, 'D')
  .toLowerCase();

export default function App() {
    const [guides, setGuides] = useState([]);
    const [allGuides, setAllGuides] = useState([]);
    const [guidesLoadError, setGuidesLoadError] = useState(false);
    const [guidesErrorMessage, setGuidesErrorMessage] = useState('');
    const [isLoadingGuides, setIsLoadingGuides] = useState(true);
    const [guidesFetchAttempt, setGuidesFetchAttempt] = useState(0);
    const isTravelerUser = (user) => {
      const role = user?.role?.toLowerCase?.() || '';
      return role === 'traveler' || role === 'tourist' || role === 'traveller';
    };
    const isGuideUser = (user) => {
      const role = user?.role?.toLowerCase?.() || '';
      return role === 'tour guide' || role === 'guide' || role === 'tourguide';
    };
    const [searchQuery, setSearchQuery] = useState('Hồ Chí Minh');
    const [selectedTag, setSelectedTag] = useState('');
    const [currentUser, setCurrentUser] = useState(null);
    
    // Trạng thái của Auth Modal
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [authTab, setAuthTab] = useState('login'); // 'login' | 'register'
    const [registerStep, setRegisterStep] = useState('info'); // 'info' | 'otp'
    
    // Biểu mẫu Nhập
    const [loginEmail, setLoginEmail] = useState('');
    const [loginPassword, setLoginPassword] = useState('');
    const [regData, setRegData] = useState({
      fullName: '',
      email: '',
      password: '',
      role: 'traveler'
    });
    const [otpInput, setOtpInput] = useState('');
    
    // Trạng thái Timer & Alert
    const [otpTimer, setOtpTimer] = useState(0);
    const [alertMessage, setAlertMessage] = useState({ type: '', text: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [isInitialLoading, setIsInitialLoading] = useState(true);
    const [isSearching, setIsSearching] = useState(false);
  
    // Trạng thái Đặt lịch (Booking)
    const [bookingGuide, setBookingGuide] = useState(null);
    const [bookingSuccess, setBookingSuccess] = useState(false);
    const [bookingError, setBookingError] = useState('');
    const [paymentNotice, setPaymentNotice] = useState('');
    const [activityRefreshKey, setActivityRefreshKey] = useState(0);
    const [activeDirectChatGuide, setActiveDirectChatGuide] = useState(null);
    const [activeChatTravelerId, setActiveChatTravelerId] = useState(null);
    const [language, setLanguage] = useState('vi');
    const shouldShowTravelerDashboard = isTravelerUser(currentUser);
    const shouldShowGuideDashboard = isGuideUser(currentUser);
    const shouldShowAdminDashboard = currentUser?.role === 'admin';
    const t = translations[language];

    useEffect(() => {
      const savedUser = localStorage.getItem('tcx43_user');
      const savedToken = localStorage.getItem('tcx43_token');

      if (savedUser && savedToken) {
        try {
          setCurrentUser(JSON.parse(savedUser));
        } catch {
          localStorage.removeItem('tcx43_user');
          localStorage.removeItem('tcx43_token');
        }
      }
    }, []);

    useEffect(() => {
      const params = new URLSearchParams(window.location.search);
      const paymentStatus = params.get('payment');
      const bookingId = params.get('bookingId');
      if (!paymentStatus) return;

      if (paymentStatus === 'success' && bookingId) {
        getBooking(bookingId)
          .then((booking) => {
            setPaymentNotice(
              booking.depositStatus === 'paid'
                ? `Thanh toán cọc ${new Intl.NumberFormat('vi-VN').format(booking.depositAmount)}₫ đã được máy chủ xác nhận.`
                : 'Máy chủ chưa xác nhận giao dịch. Vui lòng làm mới sau khi quản trị viên đối chiếu.'
            );
          })
          .catch((error) => {
            setPaymentNotice(error.message || 'Không thể xác minh trạng thái thanh toán.');
          });
      } else {
        setPaymentNotice('Giao dịch chưa được xác nhận. Bạn chưa bị ghi nhận đã thanh toán.');
      }

      window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`);
    }, []);

    useEffect(() => {
      const timer = setTimeout(() => {
        setIsInitialLoading(false);
      }, 1800);
      return () => clearTimeout(timer);
    }, []);
  
    // Bộ đếm đếm ngược cho OTP
    useEffect(() => {
      let interval;
      if (otpTimer > 0) {
        interval = setInterval(() => {
          setOtpTimer((prev) => prev - 1);
        }, 1000);
      }
      return () => clearInterval(interval);
    }, [otpTimer]);
  
    const handleSearchChange = (e) => {
      const value = e.target.value;
      setSearchQuery(value);
      filterGuides(value, selectedTag);
    };
  
    const handleTagClick = (tag) => {
      const nextTag = selectedTag === tag ? '' : tag;
      setSelectedTag(nextTag);
      setIsSearching(true);
      setTimeout(() => {
        filterGuides(searchQuery, nextTag);
        setIsSearching(false);
      }, 1200);
    };
  
    const handleSearchSubmit = (e) => {
      if (e) e.preventDefault();
      setIsSearching(true);
      setTimeout(() => {
        filterGuides(searchQuery, selectedTag);
        setIsSearching(false);
      }, 1200);
    };
  
    const filterGuides = useCallback((query, tag) => {
      let filtered = allGuides;
      if (query.trim() !== '') {
        const q = normalizeSearch(query);
        filtered = filtered.filter((guide) => {
          const searchableValues = [
            guide.name,
            guide.location,
            ...(Array.isArray(guide.tags) ? guide.tags : []),
            ...(Array.isArray(guide.languages) ? guide.languages : []),
          ];
          return searchableValues.some((value) =>
            normalizeSearch(value).includes(q)
          );
        });
      }
      if (tag) {
        filtered = filtered.filter((guide) =>
          Array.isArray(guide.tags) && guide.tags.includes(tag)
        );
      }
      setGuides(filtered);
    }, [allGuides]);

    useEffect(() => {
      let isCurrentRequest = true;

      const loadGuides = async () => {
        setIsLoadingGuides(true);
        setGuidesLoadError(false);
        setGuidesErrorMessage('');
        try {
          const fetchedGuides = await getPublicGuides();
          if (!Array.isArray(fetchedGuides)) {
            throw new Error('Invalid guides response: expected an array of guides');
          }
          if (isCurrentRequest) {
            setAllGuides(fetchedGuides);
          }
        } catch (error) {
          if (isCurrentRequest) {
            console.error('Failed to fetch public guides:', error);
            setGuidesLoadError(true);
            setGuidesErrorMessage(error.message || 'Unknown API error');
          }
        } finally {
          if (isCurrentRequest) {
            setIsLoadingGuides(false);
          }
        }
      };

      loadGuides();
      return () => {
        isCurrentRequest = false;
      };
    }, [guidesFetchAttempt]);

    useEffect(() => {
      filterGuides(searchQuery, selectedTag);
    }, [filterGuides, searchQuery, selectedTag]);
  
    const openAuthModal = (tab) => {
      setAuthTab(tab);
      setRegisterStep('info');
      setAlertMessage({ type: '', text: '' });
      setIsAuthModalOpen(true);
    };
  
    const closeAuthModal = () => {
      setIsAuthModalOpen(false);
      setOtpInput('');
      setAlertMessage({ type: '', text: '' });
    };
  
    const handleSendOTP = async (e) => {
      e.preventDefault();
      if (!regData.fullName || !regData.email || !regData.password) {
        setAlertMessage({ type: 'error', text: 'Vui lòng điền đầy đủ các trường thông tin đăng ký!' });
        return;
      }

      setIsLoading(true);
      setAlertMessage({ type: '', text: '' });

      try {
        const response = await fetch(`${API_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: regData.fullName,
            email: regData.email,
            password: regData.password,
            role: regData.role === 'guide' ? 'Tour Guide' : 'Tourist'
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || 'Đăng ký thất bại');
        }

        setRegisterStep('otp');
        setOtpTimer(60);
        setAlertMessage({ type: 'success', text: data.message || 'Mã OTP đã được gửi đến email của bạn.' });
      } catch (error) {
        setAlertMessage({ type: 'error', text: error.message });
      } finally {
        setIsLoading(false);
      }
    };
  
    const handleVerifyOTP = async (e) => {
      e.preventDefault();
      if (!otpInput) {
        setAlertMessage({ type: 'error', text: 'Vui lòng nhập mã OTP.' });
        return;
      }

      setIsLoading(true);
      setAlertMessage({ type: '', text: '' });

      try {
        const response = await fetch(`${API_URL}/auth/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: regData.email, otp: otpInput })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || 'Xác minh OTP thất bại');
        }

        localStorage.setItem('tcx43_token', data.token);
        localStorage.setItem('tcx43_user', JSON.stringify(data.user));
        setCurrentUser(data.user);
        setAlertMessage({ type: 'success', text: 'Tài khoản đã được kích hoạt thành công.' });

        setTimeout(() => {
          closeAuthModal();
          setRegData({ fullName: '', email: '', password: '', role: 'traveler' });
          setOtpInput('');
        }, 1000);
      } catch (error) {
        setAlertMessage({ type: 'error', text: error.message });
      } finally {
        setIsLoading(false);
      }
    };
  
    const handleLoginSubmit = async (e) => {
      e.preventDefault();
      if (!loginEmail || !loginPassword) {
        setAlertMessage({ type: 'error', text: 'Vui lòng cung cấp cả địa chỉ email và mật khẩu.' });
        return;
      }

      setIsLoading(true);
      setAlertMessage({ type: '', text: '' });

      try {
        const response = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail, password: loginPassword })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || 'Đăng nhập thất bại');
        }

        localStorage.setItem('tcx43_token', data.token);
        localStorage.setItem('tcx43_user', JSON.stringify(data.user));
        setCurrentUser(data.user);
        setAlertMessage({ type: 'success', text: 'Đăng nhập thành công.' });

        setTimeout(() => {
          closeAuthModal();
          setLoginEmail('');
          setLoginPassword('');
        }, 1000);
      } catch (error) {
        setAlertMessage({ type: 'error', text: error.message });
      } finally {
        setIsLoading(false);
      }
    };
  
    const handleLogout = () => {
      localStorage.removeItem('tcx43_token');
      localStorage.removeItem('tcx43_user');
      setCurrentUser(null);
    };

    const startBooking = (guide) => {
      setBookingGuide(guide);
      setBookingSuccess(false);
      setBookingError('');
    };

    const openDirectChat = (guide, travelerId = null) => {
      setActiveDirectChatGuide(guide);
      setActiveChatTravelerId(travelerId);
    };
  
    const confirmBooking = async (e, bookingDetails) => {
      e.preventDefault();
      if (!currentUser) {
        setBookingError('Vui lòng đăng nhập bằng tài khoản khách để đặt lịch.');
        return;
      }
      if (!isTravelerUser(currentUser)) {
        setBookingError('Chỉ tài khoản khách du lịch mới có thể đặt lịch.');
        return;
      }
      if (!bookingGuide) return;

      setIsLoading(true);
      setBookingError('');
      try {
        await createBooking({
          guideId: bookingGuide.id,
          ...bookingDetails,
          startDate: new Date(bookingDetails.startDate).toISOString(),
        });
        setActivityRefreshKey((key) => key + 1);
        setBookingSuccess(true);
      } catch (error) {
        setBookingError(error.message || 'Không thể gửi yêu cầu đặt lịch.');
      } finally {
        setIsLoading(false);
      }
    };
  
    return (
      <div className="flex flex-col min-h-screen bg-[#f7fbf8] text-slate-800 antialiased font-sans">
        {isInitialLoading && (
          <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-emerald-950/40 backdrop-blur-md transition-all duration-500 ease-out">
            <div className="bg-white/90 backdrop-blur-lg p-8 rounded-[40px] shadow-2xl border border-emerald-100 flex flex-col items-center max-w-sm w-full mx-4 text-center transform scale-100 animate-in fade-in zoom-in-95 duration-300">
              <div className="w-48 h-48 mb-6 overflow-hidden rounded-3xl bg-emerald-50/50 flex items-center justify-center p-2">
                <img 
                  src="/Traveler.gif" 
                  alt="Loading..." 
                  className="w-full h-full object-contain"
                />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Global Friend
              </h3>
              <p className="text-sm font-medium text-slate-500 animate-pulse font-sans">
                {t.loadingInitial}
              </p>
              <div className="mt-6 flex gap-1.5 justify-center items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          </div>
        )}

        {isSearching && (
          <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-emerald-950/40 backdrop-blur-md transition-all duration-500 ease-out">
            <div className="bg-white/90 backdrop-blur-lg p-8 rounded-[40px] shadow-2xl border border-emerald-100 flex flex-col items-center max-w-sm w-full mx-4 text-center transform scale-100 animate-in fade-in zoom-in-95 duration-300">
              <div className="w-48 h-48 mb-6 overflow-hidden rounded-3xl bg-emerald-50/50 flex items-center justify-center p-2">
                <img 
                  src="/Traveler.gif" 
                  alt="Searching..." 
                  className="w-full h-full object-contain"
                />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Global Friend
              </h3>
              <p className="text-sm font-medium text-slate-500 animate-pulse font-sans">
                {t.loadingSearch}
              </p>
              <div className="mt-6 flex gap-1.5 justify-center items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          </div>
        )}
        
        {/* 1. THANH ĐIỀU HƯỚNG */}
        <Navbar 
          currentUser={currentUser} 
          onLogout={handleLogout} 
          onOpenAuth={openAuthModal} 
          language={language}
          setLanguage={setLanguage}
          t={t}
        />

        {paymentNotice && (
          <div role="status" className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
              {paymentNotice}
            </p>
          </div>
        )}

        {(shouldShowTravelerDashboard || shouldShowGuideDashboard) && (
          <BookingWorkspace
            currentUser={currentUser}
            onOpenChat={openDirectChat}
            refreshKey={activityRefreshKey}
          />
        )}
  
        {/* 2. KHU VỰC HERO BANNER */}
        <Hero 
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          selectedTag={selectedTag}
          onTagClick={handleTagClick}
          onSearchSubmit={handleSearchSubmit}
          t={t}
        />
  
        {/* 3. TOURGUIDE DASHBOARD UI/UX */}
        {shouldShowTravelerDashboard && <TourguideDashboard t={t} />}
        
        {/* 4. GUIDE INTERNAL DASHBOARD */}
        {shouldShowGuideDashboard && (
          <TourGuideDashboardInternal
            currentUser={currentUser}
            onLogout={handleLogout}
            onOpenChat={openDirectChat}
            onUserUpdate={(updatedUser) => {
              localStorage.setItem('tcx43_user', JSON.stringify(updatedUser));
              setCurrentUser(updatedUser);
              setGuidesFetchAttempt((attempt) => attempt + 1);
            }}
          />
        )}
        {shouldShowAdminDashboard && <AdminPaymentReview />}

        {/* 6. CÁCH THỨC HOẠT ĐỘNG */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 scroll-mt-10">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <h3 className="font-bold text-3xl sm:text-4xl text-slate-800">
              {t.stepsTitle}
            </h3>
            <p className="text-slate-500 font-medium">
              {t.stepsSubtitle}
            </p>
          </div>
  
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mt-16">
            <div className="bg-white p-8 rounded-3xl border border-emerald-50 hover:shadow-xl hover:shadow-emerald-50/40 transition duration-300 relative group">
              <span className="absolute -top-6 left-8 text-5xl font-black text-emerald-100/60 group-hover:text-emerald-200 transition duration-300">01</span>
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6 mt-2">
                <Search size={22} />
              </div>
              <h4 className="font-bold text-lg mb-3">{t.step1Title}</h4>
              <p className="text-slate-500 text-sm leading-relaxed font-medium">
                {t.step1Desc}
              </p>
            </div>
  
            <div className="bg-white p-8 rounded-3xl border border-emerald-50 hover:shadow-xl hover:shadow-emerald-50/40 transition duration-300 relative group">
              <span className="absolute -top-6 left-8 text-5xl font-black text-emerald-100/60 group-hover:text-emerald-200 transition duration-300">02</span>
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6 mt-2">
                <Calendar size={22} />
              </div>
              <h4 className="font-bold text-lg mb-3">{t.step2Title}</h4>
              <p className="text-slate-500 text-sm leading-relaxed font-medium">
                {t.step2Desc}
              </p>
            </div>
  
            <div className="bg-white p-8 rounded-3xl border border-emerald-50 hover:shadow-xl hover:shadow-emerald-50/40 transition duration-300 relative group">
              <span className="absolute -top-6 left-8 text-5xl font-black text-emerald-100/60 group-hover:text-emerald-200 transition duration-300">03</span>
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6 mt-2">
                <Sparkles size={22} />
              </div>
              <h4 className="font-bold text-lg mb-3">{t.step3Title}</h4>
              <p className="text-slate-500 text-sm leading-relaxed font-medium">
                {t.step3Desc}
              </p>
            </div>
          </div>
        </section>
  
        {/* 7. DANH SÁCH HƯỚNG DẪN VIÊN */}
        <section id="guides-section" className="bg-[#f0f9f4]/50 py-20 border-y border-emerald-100/40 scroll-mt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div className="text-left space-y-2">
                <h3 className="font-bold text-3xl text-slate-800">{t.guidesTitle}</h3>
                <p className="text-slate-500 font-medium">{t.guidesSubtitle}</p>
              </div>
              {guidesLoadError && (
                <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 text-sm text-rose-700">
                  <span>
                    {language === 'vi'
                      ? 'Không thể tải dữ liệu từ máy chủ. Vui lòng kiểm tra API và kết nối cơ sở dữ liệu.'
                      : 'Unable to load guides. Check the API and database connection.'}
                  </span>
                  {guidesErrorMessage && <span>({guidesErrorMessage})</span>}
                  <button
                    type="button"
                    onClick={() => setGuidesFetchAttempt((attempt) => attempt + 1)}
                    disabled={isLoadingGuides}
                    className="font-bold underline disabled:opacity-50"
                  >
                    {isLoadingGuides
                      ? (language === 'vi' ? 'Đang tải...' : 'Loading...')
                      : (language === 'vi' ? 'Thử lại' : 'Retry')}
                  </button>
                </div>
              )}
              {selectedTag && (
                <div className="self-start flex items-center gap-2 bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-full text-xs font-bold">
                  {t.filtering}: #{selectedTag}
                  <button onClick={() => handleTagClick(selectedTag)} className="hover:text-rose-600 font-black">
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
  
            {isLoadingGuides ? (
              <p role="status" className="rounded-3xl bg-white p-10 text-center text-sm font-medium text-slate-500">
                {language === 'vi' ? 'Đang tải hướng dẫn viên...' : 'Loading guides...'}
              </p>
            ) : guides.length === 0 ? (
              <div className="bg-white rounded-3xl p-16 text-center border border-dashed border-emerald-200">
                <p className="text-slate-500 font-semibold text-lg">
                  {guidesLoadError
                    ? (language === 'vi' ? 'Không thể tải danh sách hướng dẫn viên.' : 'Unable to load guides.')
                    : t.noGuideFound}
                </p>
                {guidesLoadError ? (
                  <button
                    type="button"
                    onClick={() => setGuidesFetchAttempt((attempt) => attempt + 1)}
                    className="text-emerald-600 underline font-bold mt-2 hover:text-emerald-700"
                  >
                    {language === 'vi' ? 'Thử tải lại' : 'Retry'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setGuides(allGuides); setSearchQuery(''); setSelectedTag(''); }}
                    className="text-emerald-600 underline font-bold mt-2 hover:text-emerald-700"
                  >
                    {t.showAllGuides}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {guides.map((guide) => (
                  <GuideCard 
                    key={guide.id} 
                    guide={guide} 
                    onSelect={startBooking} 
                    onOpenDirectChat={openDirectChat}
                  />
                ))}
              </div>
            )}
  
          </div>
        </section>
  
        {/* 8. BANNER KHUYẾN KHÍCH GIA NHẬP */}
        <section className="bg-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl p-8 sm:p-16 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-10 shadow-xl shadow-emerald-100">
              <div className="space-y-4 max-w-xl text-center md:text-left z-10">
                <h3 className="font-bold text-2xl sm:text-4xl">{t.beGuideTitle}</h3>
                <p className="text-emerald-100 text-sm sm:text-base leading-relaxed">
                  {t.beGuideDesc}
                </p>
              </div>
              <button 
                onClick={() => openAuthModal('register')} 
                className="bg-white hover:bg-amber-400 text-emerald-950 hover:text-slate-900 font-extrabold px-8 py-4 rounded-2xl transition shadow-lg hover:-translate-y-0.5 whitespace-nowrap z-10"
              >
                {t.beGuideCta}
              </button>
              <div className="absolute top-[-50px] right-[-50px] w-64 h-64 bg-white/5 rounded-full z-0"></div>
            </div>
          </div>
        </section>
  
        {/* 9. CHÂN TRANG */}
        <Footer t={t} />
  
        {/* 8. MODAL ĐĂNG NHẬP / ĐĂNG KÝ XÁC MINH OTP */}
        <AuthModal 
          t={t}
          isOpen={isAuthModalOpen}
          onClose={closeAuthModal}
          authTab={authTab}
          setAuthTab={setAuthTab}
          registerStep={registerStep}
          setRegisterStep={setRegisterStep}
          regData={regData}
          setRegData={setRegData}
          loginEmail={loginEmail}
          setLoginEmail={setLoginEmail}
          loginPassword={loginPassword}
          setLoginPassword={setLoginPassword}
          otpInput={otpInput}
          setOtpInput={setOtpInput}
          otpTimer={otpTimer}
          onSendOTP={handleSendOTP}
          onVerifyOTP={handleVerifyOTP}
          onLoginSubmit={handleLoginSubmit}
          alertMessage={alertMessage}
          isLoading={isLoading}
        />
  
        {/* 9. MODAL ĐẶT LỊCH (BOOKING) */}
        <BookingModal 
          t={t}
          guide={bookingGuide}
          onClose={() => { setBookingGuide(null); setBookingError(''); }}
          onConfirm={confirmBooking}
          bookingSuccess={bookingSuccess}
          isLoading={isLoading}
          bookingError={bookingError}
        />

        {/* 10. CHATBOX AI TƯ VẤN KHÁCH HÀNG */}
        <Chatbox />

        {activeDirectChatGuide && (
          <DirectChatPanel
            guide={activeDirectChatGuide}
            currentUser={currentUser}
            travelerId={activeChatTravelerId}
            onBookingCreated={() => setActivityRefreshKey((key) => key + 1)}
            onRequestLogin={() => {
              setActiveDirectChatGuide(null);
              openAuthModal('login');
            }}
            onClose={() => setActiveDirectChatGuide(null)}
            t={t}
          />
        )}
  
      </div>
    );
  }