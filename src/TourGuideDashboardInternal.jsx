import { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Calendar, 
  CalendarCheck, 
  Wallet, 
  User, 
  Bell, 
  Settings, 
  LogOut,
  ToggleLeft,
  ToggleRight,
  Circle,
  Menu,
  X,
  Bell as BellIcon,
  User as UserIcon,
  CheckCircle,
  XCircle,
  MessageSquare,
  DollarSign,
  Star, 
  ShieldCheck, 
  Loader2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Check
} from 'lucide-react';
import { Tabs, Table, Tag, Button, message } from 'antd';
import { getDashboardStats, getAvailability, toggleAvailability, getBookings, updateBookingStatus } from './services/api';
import { io } from 'socket.io-client';

export default function TourGuideDashboardInternal({ t, language }) {
  const tr = t || {};
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [liveReady, setLiveReady] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [bookingStatus, setBookingStatus] = useState('pending');
  
  // Loading states
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  
  // API data & state
  const [metrics, setMetrics] = useState([
    { label: 'New Requests', value: 0, icon: Bell, trend: '' },
    { label: 'Weekly Earnings', value: '$0', icon: DollarSign, trend: '' },
    { label: 'Average Rating', value: '0.0', icon: Star, trend: '0 reviews' },
    { label: 'Trust Score', value: '0%', icon: ShieldCheck, trend: 'Unverified' }
  ]);
  
  const [bookings, setBookings] = useState([]);

  // Availability calendar state & month/year view
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth() + 1); // 1 to 12
  const [availabilityData, setAvailabilityData] = useState([]);
  const [pendingAvailabilityUpdates, setPendingAvailabilityUpdates] = useState([]);
  
  // Drag selection state
  const [isDragging, setIsDragging] = useState(false);
  const [dragTargetStatus, setDragTargetStatus] = useState('available');

  // Fetch dashboard stats on mount
  useEffect(() => {
    fetchDashboardStats();
  }, []);

  // Socket.io connection setup
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('tcx43_user') || '{}');
    const currentGuideId = user.guideId;
    
    if (currentGuideId) {
      const socketInstance = io('http://localhost:5003', {
        transports: ['websocket', 'polling'],
      });
      
      socketInstance.emit('join_guide_room', currentGuideId);
      
      socketInstance.on('new_booking_request', (data) => {
        message.info({
          content: `New booking request from ${data.booking.touristId?.name || 'a tourist'}`,
          duration: 5,
        });
        
        setMetrics(prev => prev.map(metric => 
          metric.label === 'New Requests' 
            ? { ...metric, value: metric.value + 1 }
            : metric
        ));
        
        if (activeTab === 'bookings' && bookingStatus === 'pending') {
          fetchBookings('pending');
        }
      });
      
      return () => {
        socketInstance.emit('leave_guide_room', currentGuideId);
        socketInstance.disconnect();
      };
    }
  }, [activeTab, bookingStatus]);

  // Fetch bookings when status tab changes
  useEffect(() => {
    if (activeTab === 'bookings') {
      fetchBookings(bookingStatus);
    }
  }, [activeTab, bookingStatus]);

  const fetchDashboardStats = async () => {
    try {
      setLoadingStats(true);
      const response = await getDashboardStats();
      
      setMetrics([
        { 
          label: 'New Requests', 
          value: response.data.newRequestsCount, 
          icon: Bell, 
          trend: '' 
        },
        { 
          label: 'Weekly Earnings', 
          value: `$${response.data.weeklyEarnings.current}`, 
          icon: DollarSign, 
          trend: `${response.data.weeklyEarnings.diffPercentage > 0 ? '+' : ''}${response.data.weeklyEarnings.diffPercentage}% vs last week` 
        },
        { 
          label: 'Average Rating', 
          value: response.data.averageRating.toFixed(1), 
          icon: Star, 
          trend: `${response.data.reviewsCount} reviews` 
        },
        { 
          label: 'Trust Score', 
          value: `${response.data.trustScore}%`, 
          icon: ShieldCheck, 
          trend: response.data.verificationStatus 
        }
      ]);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchBookings = async (status) => {
    try {
      const response = await getBookings(status);
      setBookings(response.data.bookings || []);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
    }
  };

  const handleBookingStatusUpdate = async (bookingId, newStatus) => {
    try {
      await updateBookingStatus(bookingId, newStatus);
      message.success(`Booking ${newStatus === 'upcoming' ? 'accepted' : 'declined'} successfully`);
      fetchBookings(bookingStatus);
      fetchDashboardStats();
    } catch (error) {
      console.error('Failed to update booking status:', error);
      message.error('Failed to update booking status');
    }
  };

  // Handle global mouse up to stop drag selection
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      setIsDragging(false);
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  const handlePrevMonth = () => {
    if (calendarMonth === 1) {
      setCalendarMonth(12);
      setCalendarYear(calendarYear - 1);
    } else {
      setCalendarMonth(calendarMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth === 12) {
      setCalendarMonth(1);
      setCalendarYear(calendarYear + 1);
    } else {
      setCalendarMonth(calendarMonth + 1);
    }
  };

  const handleToday = () => {
    const today = new Date();
    setCalendarMonth(today.getMonth() + 1);
    setCalendarYear(today.getFullYear());
  };

  // Fetch availability when month/year changes or when calendar tab is active
  useEffect(() => {
    if (activeTab === 'calendar') {
      fetchAvailability(calendarMonth, calendarYear);
    }
  }, [activeTab, calendarMonth, calendarYear]);

  const fetchAvailability = async (month, year) => {
    try {
      setLoadingAvailability(true);
      const response = await getAvailability(month, year);
      setAvailabilityData(response.data.availability || []);
    } catch (error) {
      console.error('Failed to fetch availability:', error);
      message.error('Failed to load availability');
    } finally {
      setLoadingAvailability(false);
    }
  };

  const getDateStatus = (dateStr) => {
    const record = availabilityData.find((r) => {
      const dStr = typeof r.date === 'string' ? r.date.split('T')[0] : new Date(r.date).toISOString().split('T')[0];
      return dStr === dateStr;
    });
    return record?.status === 'available' ? 'available' : 'unavailable';
  };

  const updateSingleDateStatus = (dateStr, newStatus) => {
    setAvailabilityData((prev) => {
      const updated = [...prev];
      const idx = updated.findIndex((r) => {
        const rStr = typeof r.date === 'string' ? r.date.split('T')[0] : new Date(r.date).toISOString().split('T')[0];
        return rStr === dateStr;
      });
      if (idx >= 0) {
        updated[idx] = { ...updated[idx], status: newStatus };
      } else {
        updated.push({ date: dateStr, status: newStatus });
      }
      return updated;
    });

    setPendingAvailabilityUpdates((prev) => [
      ...prev.filter((u) => u.date !== dateStr),
      { date: dateStr, status: newStatus },
    ]);
  };

  const handleDateMouseDown = (dateStr) => {
    const currentStatus = getDateStatus(dateStr);
    const targetStatus = currentStatus === 'available' ? 'unavailable' : 'available';
    setDragTargetStatus(targetStatus);
    setIsDragging(true);
    updateSingleDateStatus(dateStr, targetStatus);
  };

  const handleDateMouseEnter = (dateStr) => {
    if (isDragging) {
      updateSingleDateStatus(dateStr, dragTargetStatus);
    }
  };

  const handleBatchUpdate = (datesArray, newStatus) => {
    setAvailabilityData((prev) => {
      const updated = [...prev];
      datesArray.forEach((dateStr) => {
        const idx = updated.findIndex((r) => {
          const rStr = typeof r.date === 'string' ? r.date.split('T')[0] : new Date(r.date).toISOString().split('T')[0];
          return rStr === dateStr;
        });
        if (idx >= 0) {
          updated[idx] = { ...updated[idx], status: newStatus };
        } else {
          updated.push({ date: dateStr, status: newStatus });
        }
      });
      return updated;
    });

    const pendingItems = datesArray.map((dateStr) => ({ date: dateStr, status: newStatus }));
    setPendingAvailabilityUpdates((prev) => [
      ...prev.filter((p) => !datesArray.includes(p.date)),
      ...pendingItems,
    ]);
  };

  const getDaysInMonth = (month, year) => {
    const totalDays = new Date(year, month, 0).getDate();
    const daysArr = [];
    for (let day = 1; day <= totalDays; day++) {
      const dayStr = String(day).padStart(2, '0');
      const monthStr = String(month).padStart(2, '0');
      daysArr.push(`${year}-${monthStr}-${dayStr}`);
    }
    return daysArr;
  };

  const handleSelectWeekdays = () => {
    const days = getDaysInMonth(calendarMonth, calendarYear);
    const weekdays = days.filter((dateStr) => {
      const dayOfWeek = new Date(dateStr).getDay();
      return dayOfWeek >= 1 && dayOfWeek <= 5; // Mon-Fri
    });
    handleBatchUpdate(weekdays, 'available');
  };

  const handleSelectWeekends = () => {
    const days = getDaysInMonth(calendarMonth, calendarYear);
    const weekends = days.filter((dateStr) => {
      const dayOfWeek = new Date(dateStr).getDay();
      return dayOfWeek === 0 || dayOfWeek === 6; // Sun or Sat
    });
    handleBatchUpdate(weekends, 'available');
  };

  const handleClearMonth = () => {
    const days = getDaysInMonth(calendarMonth, calendarYear);
    handleBatchUpdate(days, 'unavailable');
  };

  // Debounced API call for availability updates
  useEffect(() => {
    if (pendingAvailabilityUpdates.length === 0) return;
    
    const timer = setTimeout(async () => {
      try {
        await toggleAvailability(pendingAvailabilityUpdates);
        message.success('Cập nhật lịch rảnh thành công');
        setPendingAvailabilityUpdates([]);
      } catch (error) {
        console.error('Failed to update availability:', error);
        message.error('Lỗi khi cập nhật lịch rảnh');
        fetchAvailability(calendarMonth, calendarYear);
      }
    }, 400); // 400ms debounce
    
    return () => clearTimeout(timer);
  }, [pendingAvailabilityUpdates, calendarMonth, calendarYear]);

  const navItems = [
    { icon: LayoutDashboard, label: tr.tgOverview || 'Overview', id: 'overview' },
    { icon: Calendar, label: tr.tgCalendarTab || 'Availability Calendar', id: 'calendar' },
    { icon: CalendarCheck, label: tr.tgBookingsTab || 'Bookings', id: 'bookings' },
    { icon: Wallet, label: tr.tgWalletTab || 'Wallet & Earnings', id: 'wallet' },
    { icon: User, label: tr.tgProfileTab || 'Profile & Tour Manager', id: 'profile' },
    { icon: Bell, label: tr.tgNotificationsTab || 'Notifications', id: 'notifications' },
    { icon: Settings, label: tr.tgSettingsTab || 'Account Settings', id: 'settings' },
  ];

  const bookingColumns = [
    {
      title: 'Booking ID',
      dataIndex: '_id',
      key: '_id',
      render: (text) => <span className="font-semibold text-sm">{text.slice(-6).toUpperCase()}</span>
    },
    {
      title: 'Client',
      key: 'client',
      render: (_, record) => (
        <span className="font-medium text-sm">
          {record.touristId?.name || 'Unknown'}
        </span>
      )
    },
    {
      title: 'Date & Time',
      key: 'datetime',
      render: (_, record) => (
        <div className="text-sm">
          <div className="font-medium">{new Date(record.startDate).toLocaleDateString()}</div>
          <div className="text-slate-500">{new Date(record.startDate).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
        </div>
      )
    },
    {
      title: 'Duration',
      key: 'duration',
      render: (_, record) => {
        const start = new Date(record.startDate);
        const end = new Date(record.endDate);
        const hours = Math.round((end - start) / (1000 * 60 * 60));
        return <span className="text-sm">{hours} hour{hours !== 1 ? 's' : ''}</span>;
      }
    },
    {
      title: 'Amount',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (text, record) => (
        <span className="font-semibold text-sm">{record.currency} {text}</span>
      )
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusConfig = {
          pending: { color: 'orange', text: 'Pending Confirmation' },
          upcoming: { color: 'blue', text: 'Upcoming' },
          'in_progress': { color: 'green', text: 'In Progress' },
          completed: { color: 'default', text: 'Completed' },
          cancelled: { color: 'red', text: 'Cancelled' }
        };
        return <Tag color={statusConfig[status]?.color || 'default'}>{statusConfig[status]?.text || status}</Tag>;
      }
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <div className="flex gap-2">
          {record.status === 'pending' && (
            <>
              <Button 
                size="small" 
                icon={<CheckCircle size={14} />}
                onClick={() => handleBookingStatusUpdate(record._id, 'upcoming')}
              >
                Accept
              </Button>
              <Button 
                size="small" 
                icon={<XCircle size={14} />}
                onClick={() => handleBookingStatusUpdate(record._id, 'cancelled')}
              >
                Decline
              </Button>
            </>
          )}
          <Button size="small" icon={<MessageSquare size={14} />}>Message</Button>
        </div>
      )
    }
  ];

  return (
    <div className="min-h-screen flex">
      {/* LEFT NAVIGATION SIDEBAR */}
      <aside 
        className={`bg-white border-r border-slate-200 flex flex-col transition-all duration-300 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Logo */}
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            {!sidebarCollapsed && (
              <span className="font-black text-lg">Global Friends</span>
            )}
            <button 
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="ml-auto p-1 rounded-lg hover:bg-slate-100"
            >
              {sidebarCollapsed ? <Menu size={20} /> : <X size={20} />}
            </button>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 py-4 px-3 space-y-1">
          {navItems.map((item, idx) => (
            <button
              key={idx}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                activeTab === item.id 
                  ? 'bg-slate-100' 
                  : 'hover:bg-slate-50'
              }`}
            >
              <item.icon size={20} className="flex-shrink-0" />
              {!sidebarCollapsed && (
                <span className="text-sm font-medium">{item.label}</span>
              )}
            </button>
          ))}
        </nav>

        {/* Bottom Utility - Live Ready Toggle */}
        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Circle 
                size={12} 
                className={liveReady ? 'fill-green-500 text-green-500' : 'fill-slate-400 text-slate-400'}
              />
              {liveReady && (
                <Circle 
                  size={12} 
                  className="absolute top-0 left-0 fill-green-500 text-green-500 animate-ping"
                />
              )}
            </div>
            {!sidebarCollapsed && (
              <div className="flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {liveReady ? 'Online' : 'Offline'}
                </p>
                <p className="text-xs text-slate-600">Live Ready Mode</p>
              </div>
            )}
            <button 
              onClick={() => setLiveReady(!liveReady)}
              className="ml-auto"
            >
              {liveReady ? <ToggleRight size={24} className="text-green-500" /> : <ToggleLeft size={24} className="text-slate-400" />}
            </button>
          </div>
        </div>

        {/* Logout */}
        <div className="p-4 border-t border-slate-200">
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-red-50 text-red-600 transition-all duration-200">
            <LogOut size={20} className="flex-shrink-0" />
            {!sidebarCollapsed && <span className="text-sm font-medium">Logout</span>}
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 min-h-screen bg-slate-50">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-black text-slate-900">{tr.tgHeaderTitle || 'Tour Guide Dashboard'}</h1>
            <div className="flex items-center gap-4">
              <button className="relative p-2 rounded-xl hover:bg-slate-100 transition-colors">
                <BellIcon size={20} className="text-slate-600" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
              </button>
              <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">Mai Hanoi</p>
                  <p className="text-xs text-slate-500">Tour Guide</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                  <UserIcon size={20} className="text-slate-600" />
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="p-6 space-y-6">
          {/* Top Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {loadingStats ? (
              <div className="col-span-full flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-slate-400" size={32} />
              </div>
            ) : (
              metrics.map((metric, idx) => (
                <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="p-2 rounded-xl bg-slate-100">
                      <metric.icon size={20} className="text-slate-600" />
                    </div>
                  </div>
                  <p className="text-2xl font-black text-slate-900 mb-1">{metric.value}</p>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{metric.label}</p>
                  <p className="text-xs text-slate-400">{metric.trend}</p>
                </div>
              ))
            )}
          </div>

          {/* Main Content Panel - Tabbed View */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <Tabs 
              activeKey={activeTab}
              onChange={setActiveTab}
              className="px-6 pt-6"
              items={[
                {
                  key: 'calendar',
                  label: (
                    <span className="flex items-center gap-2 font-semibold">
                      <Calendar size={16} />
                      {tr.tgCalendarTab || 'Availability Calendar'}
                    </span>
                  ),
                  children: (
                    <div className="pb-6 select-none">
                      {/* Calendar Header with Navigation & Statistics */}
                      <div className="mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
                        {/* Month / Year Navigator */}
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
                            <button 
                              onClick={handlePrevMonth} 
                              className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                              title="Tháng trước"
                            >
                              <ChevronLeft size={18} />
                            </button>
                            <span className="px-3 py-1 font-extrabold text-slate-800 text-base min-w-[140px] text-center capitalize">
                              {new Date(calendarYear, calendarMonth - 1).toLocaleDateString(language === 'en' ? 'en-US' : 'vi-VN', { month: 'long', year: 'numeric' })}
                            </span>
                            <button 
                              onClick={handleNextMonth} 
                              className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                              title="Tháng sau"
                            >
                              <ChevronRight size={18} />
                            </button>
                          </div>

                          <button 
                            onClick={handleToday}
                            className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition shadow-sm"
                          >
                            {tr.tgToday || 'Hôm nay'}
                          </button>
                        </div>

                        {/* Legend & Availability Count */}
                        <div className="flex items-center gap-4 text-xs font-semibold">
                          <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200/60 px-3 py-1.5 rounded-xl">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            <span>{tr.tgSelectedCount || 'Đã chọn:'} <strong className="text-emerald-700">{availabilityData.filter(r => r.status === 'available').length} {tr.tgAvailableDays || 'ngày rảnh'}</strong></span>
                          </div>

                          <div className="flex items-center gap-3 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-slate-600">
                            <div className="flex items-center gap-1.5">
                              <span className="w-3 h-3 rounded bg-emerald-500"></span>
                              <span>{tr.tgStatusAvailable || 'Có thể làm việc'}</span>
                            </div>
                            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                              <span className="w-3 h-3 rounded bg-slate-200"></span>
                              <span>{tr.tgStatusUnavailable || 'Bận'}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Quick Action Presets */}
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-slate-400 uppercase tracking-wider">{tr.tgQuickSelect || 'Chọn nhanh:'}</span>
                          <button 
                            onClick={handleSelectWeekdays}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-xl border border-emerald-200/60 transition flex items-center gap-1"
                          >
                            <Sparkles size={12} /> {tr.tgWeekdaysBtn || 'T2 - T6 (Trong tuần)'}
                          </button>
                          <button 
                            onClick={handleSelectWeekends}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-xl border border-emerald-200/60 transition flex items-center gap-1"
                          >
                            <Sparkles size={12} /> {tr.tgWeekendsBtn || 'T7 - CN (Cuối tuần)'}
                          </button>
                          <button 
                            onClick={handleClearMonth}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-bold rounded-xl border border-slate-200 transition"
                          >
                            {tr.tgClearMonthBtn || 'Xóa chọn tháng này'}
                          </button>
                        </div>

                        <p className="text-xs text-slate-500 font-medium">
                          {tr.tgDragTip || '💡 Mẹo: Nhấn giữ chuột và kéo rê qua nhiều ngày để chọn nhanh hàng loạt ngày rảnh!'}
                        </p>
                      </div>

                      {/* Drag-to-Select Calendar Grid */}
                      {loadingAvailability ? (
                        <div className="flex items-center justify-center py-20 bg-slate-50 rounded-3xl border border-slate-200">
                          <Loader2 className="animate-spin text-emerald-500" size={36} />
                        </div>
                      ) : (() => {
                        const firstDayIndex = (new Date(calendarYear, calendarMonth - 1, 1).getDay() + 6) % 7;
                        const daysInMonth = new Date(calendarYear, calendarMonth, 0).getDate();
                        const prevMonthDays = new Date(calendarYear, calendarMonth - 1, 0).getDate();

                        const daysList = [];

                        for (let i = firstDayIndex - 1; i >= 0; i--) {
                          daysList.push({ dayNum: prevMonthDays - i, isCurrentMonth: false });
                        }

                        const todayStr = new Date().toISOString().split('T')[0];
                        for (let d = 1; d <= daysInMonth; d++) {
                          const monthStr = String(calendarMonth).padStart(2, '0');
                          const dayStr = String(d).padStart(2, '0');
                          const dateStr = `${calendarYear}-${monthStr}-${dayStr}`;
                          daysList.push({
                            dayNum: d,
                            dateStr,
                            isCurrentMonth: true,
                            isToday: dateStr === todayStr,
                            status: getDateStatus(dateStr)
                          });
                        }

                        const totalCells = Math.ceil(daysList.length / 7) * 7;
                        const nextMonthPadding = totalCells - daysList.length;
                        for (let n = 1; n <= nextMonthPadding; n++) {
                          daysList.push({ dayNum: n, isCurrentMonth: false });
                        }

                        const weekHeader = language === 'en' 
                          ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                          : ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];

                        return (
                          <div className="border border-slate-200 rounded-3xl overflow-hidden shadow-sm bg-white">
                            {/* Weekday Header */}
                            <div className="grid grid-cols-7 bg-slate-100/80 border-b border-slate-200 text-center font-bold text-xs text-slate-600 py-3 uppercase tracking-wider">
                              {weekHeader.map((w, idx) => (
                                <div key={idx} className={idx >= 5 ? 'text-emerald-600' : ''}>{w}</div>
                              ))}
                            </div>

                            {/* Days Grid */}
                            <div className="grid grid-cols-7 gap-1.5 p-3 bg-slate-50/50 cursor-pointer">
                              {daysList.map((cell, idx) => {
                                if (!cell.isCurrentMonth) {
                                  return (
                                    <div 
                                      key={idx} 
                                      className="h-20 sm:h-24 p-2 bg-slate-100/40 border border-slate-200/50 rounded-2xl opacity-40 select-none flex flex-col justify-between"
                                    >
                                      <span className="text-xs font-semibold text-slate-400">{cell.dayNum}</span>
                                    </div>
                                  );
                                }

                                const isAvailable = cell.status === 'available';

                                return (
                                  <div
                                    key={idx}
                                    onMouseDown={() => handleDateMouseDown(cell.dateStr)}
                                    onMouseEnter={() => handleDateMouseEnter(cell.dateStr)}
                                    className={`h-20 sm:h-24 p-2.5 rounded-2xl border transition-all duration-150 select-none flex flex-col justify-between relative group ${
                                      isAvailable
                                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-emerald-400 shadow-md shadow-emerald-500/20 scale-[0.99] hover:scale-100'
                                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-slate-50'
                                    } ${cell.isToday ? 'ring-2 ring-emerald-500 ring-offset-2' : ''}`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className={`text-sm font-black ${isAvailable ? 'text-white' : 'text-slate-800'}`}>
                                        {cell.dayNum}
                                      </span>
                                      {cell.isToday && (
                                        <span className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                                          isAvailable ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                                        }`}>
                                          {tr.tgToday || 'Hôm nay'}
                                        </span>
                                      )}
                                    </div>

                                    <div className="mt-auto flex items-center justify-between">
                                      {isAvailable ? (
                                        <span className="text-xs font-extrabold flex items-center gap-1 bg-white/20 backdrop-blur-xs px-2 py-0.5 rounded-lg text-white">
                                          <Check size={12} className="stroke-[3]" /> {tr.tgAvailableBadge || 'Rảnh'}
                                        </span>
                                      ) : (
                                        <span className="text-xs font-medium text-slate-400 group-hover:text-emerald-600 transition">
                                          {tr.tgSelectAvailableHover || '+ Chọn rảnh'}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )
                },
                {
                  key: 'bookings',
                  label: (
                    <span className="flex items-center gap-2 font-semibold">
                      <CalendarCheck size={16} />
                      Booking Management
                    </span>
                  ),
                  children: (
                    <div className="pb-6">
                      {/* Status Filter Tabs */}
                      <Tabs
                        activeKey={bookingStatus}
                        onChange={setBookingStatus}
                        className="mb-4"
                        items={[
                          { key: 'pending', label: 'Pending Confirmation' },
                          { key: 'upcoming', label: 'Upcoming' },
                          { key: 'in-progress', label: 'In Progress' },
                          { key: 'completed', label: 'Completed' },
                          { key: 'cancelled', label: 'Cancelled' }
                        ]}
                      />
                      
                      {/* Booking Table */}
                      <Table 
                        columns={bookingColumns}
                        dataSource={bookings.filter(b => b.status === bookingStatus || bookingStatus === 'pending')}
                        rowKey="id"
                        pagination={false}
                        className="booking-table"
                      />
                    </div>
                  )
                }
              ]}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
