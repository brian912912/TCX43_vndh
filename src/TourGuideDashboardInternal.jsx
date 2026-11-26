import { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Calendar, 
  CalendarCheck, 
  User, 
  Bell, 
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
  Loader2
} from 'lucide-react';
import { Calendar as AntCalendar, Tabs, Table, Tag, Button, message } from 'antd';
import { getDashboardStats, getAvailability, toggleAvailability, getBookings, updateBookingStatus } from './services/api';
import GuideProfileEditor from './GuideProfileEditor';
import { io } from 'socket.io-client';

const API_ORIGIN = new URL(
  process.env.REACT_APP_API_URL || 'http://localhost:5003/api'
).origin;

export default function TourGuideDashboardInternal({ currentUser, onUserUpdate, onLogout, onOpenChat }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [liveReady, setLiveReady] = useState(true);
  const [activeTab, setActiveTab] = useState(currentUser?.profileCompleted === false ? 'profile' : 'overview');
  const [bookingStatus, setBookingStatus] = useState('pending');
  
  // Loading states
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  
  // Availability calendar state
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [availabilityData, setAvailabilityData] = useState([]);
  const [pendingAvailabilityUpdates, setPendingAvailabilityUpdates] = useState([]);
  
  // API data
  const [metrics, setMetrics] = useState([
    { label: 'New Requests', value: 0, icon: Bell, trend: '' },
    { label: 'Weekly Earnings', value: '0₫', icon: DollarSign, trend: '' },
    { label: 'Average Rating', value: '0.0', icon: Star, trend: '0 reviews' },
    { label: 'Trust Score', value: '0%', icon: ShieldCheck, trend: 'Unverified' }
  ]);
  
  const [bookings, setBookings] = useState([]);

  // Fetch dashboard stats on mount
  useEffect(() => {
    fetchDashboardStats();
  }, []);

  // Socket.io connection setup
  useEffect(() => {
    // Get guide ID from localStorage (assuming it's stored there after login)
    const user = JSON.parse(localStorage.getItem('tcx43_user') || '{}');
    const currentGuideId = user.guideId; // This should be set after guide profile creation
    
    if (currentGuideId) {
      // Connect to Socket.io server
      const socketInstance = io(API_ORIGIN, {
        transports: ['websocket', 'polling'],
        auth: { token: localStorage.getItem('tcx43_token') },
      });
      
      // Join guide-specific room
      socketInstance.emit('join_guide_room', currentGuideId);
      
      // Listen for new booking requests
      socketInstance.on('new_booking_request', (data) => {
        // Show toast notification
        message.info({
          content: `New booking request from ${data.booking.touristId?.name || 'a tourist'}`,
          duration: 5,
        });
        
        // Auto-increment NEW REQUESTS counter
        setMetrics(prev => prev.map(metric => 
          metric.label === 'New Requests' 
            ? { ...metric, value: metric.value + 1 }
            : metric
        ));
        
        // Refresh bookings if on bookings tab
        if (activeTab === 'bookings' && bookingStatus === 'pending') {
          fetchBookings('pending');
        }
      });
      
      // Cleanup on unmount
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

  // Fetch availability when month/year changes or when calendar tab is active
  useEffect(() => {
    if (activeTab === 'calendar') {
      fetchAvailability(currentMonth, currentYear);
    }
  }, [activeTab, currentMonth, currentYear]);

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
          value: `${new Intl.NumberFormat('vi-VN').format(response.data.weeklyEarnings.current)}₫`,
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
      message.error('Failed to load dashboard statistics');
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchBookings = async (status) => {
    try {
      const response = await getBookings(status);
      setBookings(response.data.bookings);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
      message.error('Failed to load bookings');
    }
  };

  const handleBookingStatusUpdate = async (bookingId, newStatus) => {
    try {
      await updateBookingStatus(bookingId, newStatus);
      message.success(`Booking ${newStatus === 'upcoming' ? 'accepted' : 'declined'} successfully`);
      
      // Refresh bookings and stats
      fetchBookings(bookingStatus);
      fetchDashboardStats();
    } catch (error) {
      console.error('Failed to update booking status:', error);
      message.error('Failed to update booking status');
    }
  };

  const fetchAvailability = async (month, year) => {
    try {
      setLoadingAvailability(true);
      const response = await getAvailability(month, year);
      setAvailabilityData(response.data.availability);
    } catch (error) {
      console.error('Failed to fetch availability:', error);
      message.error('Failed to load availability');
    } finally {
      setLoadingAvailability(false);
    }
  };

  const handleDateClick = (date) => {
    // Optimistic UI update
    const dateStr = date.format('YYYY-MM-DD');
    const existingRecord = availabilityData.find(
      (record) => String(record.date).slice(0, 10) === dateStr
    );
    
    const newStatus = existingRecord?.status === 'available' ? 'unavailable' : 'available';
    
    // Update local state immediately
    const updatedAvailability = availabilityData.map((record) => {
      const recordDateStr = String(record.date).slice(0, 10);
      if (recordDateStr === dateStr) {
        return { ...record, status: newStatus };
      }
      return record;
    });
    
    if (!existingRecord) {
      updatedAvailability.push({
        date: new Date(dateStr),
        status: newStatus,
      });
    }
    
    setAvailabilityData(updatedAvailability);
    
    // Add to pending updates for debounced API call
    setPendingAvailabilityUpdates((prev) => [
      ...prev.filter((u) => u.date !== dateStr),
      { date: dateStr, status: newStatus },
    ]);
  };

  // Debounced API call for availability updates
  useEffect(() => {
    if (pendingAvailabilityUpdates.length === 0) return;
    
    const timer = setTimeout(async () => {
      try {
        await toggleAvailability(pendingAvailabilityUpdates);
        message.success('Availability updated successfully');
        setPendingAvailabilityUpdates([]);
      } catch (error) {
        console.error('Failed to update availability:', error);
        message.error('Failed to update availability');
        // Revert optimistic updates on error
        fetchAvailability(currentMonth, currentYear);
      }
    }, 500); // 500ms debounce
    
    return () => clearTimeout(timer);
  }, [pendingAvailabilityUpdates, currentMonth, currentYear]);

  const navItems = [
    { icon: LayoutDashboard, label: 'Overview', id: 'overview' },
    { icon: Calendar, label: 'Availability Calendar', id: 'calendar' },
    { icon: CalendarCheck, label: 'Bookings', id: 'bookings' },
    { icon: User, label: 'Profile & Tour Manager', id: 'profile' },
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
          awaiting_deposit: { color: 'gold', text: 'Waiting for traveler deposit' },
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
          <Button
            size="small"
            icon={<MessageSquare size={14} />}
            onClick={() => onOpenChat?.({
              id: currentUser?.guideId || currentUser?.id,
              name: record.touristId?.name || 'Khách du lịch',
              avatar: '',
            }, record.touristId?.id)}
          >
            Message
          </Button>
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
          <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-red-50 text-red-600 transition-all duration-200">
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
            <h1 className="text-2xl font-black text-slate-900">Tour Guide Dashboard</h1>
            <div className="flex items-center gap-4">
              <button className="relative p-2 rounded-xl hover:bg-slate-100 transition-colors">
                <BellIcon size={20} className="text-slate-600" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
              </button>
              <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                <div className="text-right">
                      <p className="text-sm font-bold text-slate-900">{currentUser?.name || 'Hướng dẫn viên'}</p>
                  <p className="text-xs text-slate-500">Tour Guide</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                      {currentUser?.avatar
                        ? <img src={currentUser.avatar} alt="" className="h-full w-full rounded-full object-cover" />
                        : <UserIcon size={20} className="text-slate-600" />}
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
                  key: 'overview',
                  label: (
                    <span className="flex items-center gap-2 font-semibold">
                      <LayoutDashboard size={16} />
                      Overview
                    </span>
                  ),
                  children: (
                    <div className="pb-6 text-sm leading-6 text-slate-600">
                      <p>Xin chào {currentUser?.name || 'bạn'}.</p>
                      <p>Quản lý lịch rảnh, xác nhận đề nghị đặt tour và cập nhật hồ sơ của bạn tại đây.</p>
                    </div>
                  ),
                },
                {
                  key: 'calendar',
                  label: (
                    <span className="flex items-center gap-2 font-semibold">
                      <Calendar size={16} />
                      Availability Calendar
                    </span>
                  ),
                  children: (
                    <div className="pb-6">
                      <div className="mb-4 flex items-center justify-between">
                        <p className="text-sm text-slate-600">
                          Click a date to toggle availability. Green = Available, Gray = Unavailable
                        </p>
                        <div className="flex items-center gap-4 text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-emerald-500"></div>
                            <span>Available</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-slate-200"></div>
                            <span>Unavailable</span>
                          </div>
                        </div>
                      </div>
                      {loadingAvailability ? (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="animate-spin text-slate-400" size={32} />
                        </div>
                      ) : (
                        <div className="tourguide-calendar">
                          <AntCalendar 
                            fullscreen={false}
                            className="w-full"
                            selectable
                            onSelect={handleDateClick}
                            onPanelChange={(date) => {
                              setCurrentMonth(date.month() + 1);
                              setCurrentYear(date.year());
                            }}
                            dateFullCellRender={(date) => {
                              const dateStr = date.format('YYYY-MM-DD');
                              const record = availabilityData.find(
                                (r) => String(r.date).slice(0, 10) === dateStr
                              );
                              const status = record?.status || 'unavailable';
                              return (
                                <div
                                  className={`ant-picker-cell-inner ${
                                    status === 'available' ? 'bg-emerald-100' : 'bg-slate-50'
                                  }`}
                                >
                                  {date.date()}
                                </div>
                              );
                            }}
                          />
                        </div>
                      )}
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
                        dataSource={bookings.filter((booking) => (
                          bookingStatus === 'upcoming'
                            ? ['upcoming', 'awaiting_deposit'].includes(booking.status)
                            : booking.status === bookingStatus
                        ))}
                        rowKey="id"
                        pagination={false}
                        className="booking-table"
                      />
                    </div>
                  )
                },
                {
                  key: 'profile',
                  label: (
                    <span className="flex items-center gap-2 font-semibold">
                      <User size={16} />
                      Hồ sơ & dịch vụ
                    </span>
                  ),
                  children: (
                    <GuideProfileEditor currentUser={currentUser} onUserUpdate={onUserUpdate} />
                  ),
                }
              ]}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
