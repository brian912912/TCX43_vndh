import { useCallback, useEffect, useRef, useState } from 'react';
import { X, Send, MapPin, Navigation, Sparkles, Handshake } from 'lucide-react';
import { acceptDirectOffer, getDirectMessages, sendDirectMessage } from './services/api';

function buildMapsUrl(latitude, longitude) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getDefaultOfferDate() {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setHours(10, 0, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function DirectChatPanel({
  guide,
  onClose,
  currentUser,
  travelerId,
  onRequestLogin,
  onBookingCreated,
  t,
}) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [isSharingLocation, setIsSharingLocation] = useState(false);
  const [locationStatus, setLocationStatus] = useState('Chưa chia sẻ vị trí');
  const [errorMessage, setErrorMessage] = useState('');
  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState(String(guide?.rate || 500000));
  const [offerStartDate, setOfferStartDate] = useState(getDefaultOfferDate);
  const [offerHours, setOfferHours] = useState(4);
  const [acceptPhone, setAcceptPhone] = useState('');
  const [busyOfferId, setBusyOfferId] = useState('');
  const messagesEndRef = useRef(null);
  const watchIdRef = useRef(null);
  const lastSharedRef = useRef(null);

  const refreshMessages = useCallback(async () => {
    if (!currentUser || !guide?.id) return;
    const records = await getDirectMessages(guide.id, travelerId);
    setMessages(records.map((message) => ({
      ...message,
      role: message.senderId === currentUser.id ? 'user' : 'guide',
    })));
  }, [currentUser, guide?.id, travelerId]);

  useEffect(() => {
    if (!currentUser) return undefined;
    let active = true;
    const loadMessages = async () => {
      try {
        const records = await getDirectMessages(guide.id, travelerId);
        if (active) {
          setMessages(records.map((message) => ({
            ...message,
            role: message.senderId === currentUser.id ? 'user' : 'guide',
          })));
          setErrorMessage('');
        }
      } catch (error) {
        if (active) setErrorMessage(error.message || 'Không thể tải cuộc trò chuyện.');
      }
    };
    loadMessages();
    const timer = window.setInterval(loadMessages, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [currentUser, guide.id, travelerId]);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
  }, []);

  const handleSend = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !currentUser) return;

    try {
      await sendDirectMessage(guide.id, { kind: 'text', content }, travelerId);
      setDraft('');
      setErrorMessage('');
      await refreshMessages();
    } catch (error) {
      setErrorMessage(error.message || 'Không gửi được tin nhắn.');
    }
  };

  const handleSendOffer = async (event) => {
    event.preventDefault();
    if (!currentUser) {
      onRequestLogin?.();
      return;
    }
    const hourlyRate = Number(offerAmount);
    try {
      await sendDirectMessage(guide.id, {
        kind: 'offer',
        amountVnd: hourlyRate,
        startDate: new Date(offerStartDate).toISOString(),
        hours: Number(offerHours),
        content: `Đề xuất ${new Intl.NumberFormat('vi-VN').format(hourlyRate)}₫/giờ · ${new Date(offerStartDate).toLocaleString('vi-VN')} · ${offerHours} giờ`,
      }, travelerId);
      setOfferFormOpen(false);
      setErrorMessage('');
      await refreshMessages();
    } catch (error) {
      setErrorMessage(error.message || 'Không thể gửi đề xuất giá.');
    }
  };

  const handleAcceptOffer = async (chatMessage) => {
    setBusyOfferId(chatMessage.id);
    setErrorMessage('');
    try {
      await acceptDirectOffer(guide.id, chatMessage.id, acceptPhone);
      setAcceptPhone('');
      onBookingCreated?.();
      await refreshMessages();
    } catch (error) {
      setErrorMessage(error.message || 'Không thể xác nhận đề xuất này.');
    } finally {
      setBusyOfferId('');
    }
  };

  const handleToggleLocationShare = () => {
    if (!currentUser) {
      onRequestLogin?.();
      return;
    }
    if (!navigator.geolocation) {
      setLocationStatus(t?.chatLocationUnsupported || 'Trình duyệt không hỗ trợ định vị');
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setIsSharingLocation(false);
      setLocationStatus(t?.chatLocationStopped || 'Đã dừng chia sẻ vị trí');
      return;
    }

    setIsSharingLocation(true);
    setLocationStatus(t?.chatLocationSharing || 'Đang chia sẻ vị trí...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const previous = lastSharedRef.current;
        if (previous) {
          const movedEnough = Math.abs(latitude - previous.latitude) >= 0.001 ||
            Math.abs(longitude - previous.longitude) >= 0.001;
          if (!movedEnough && Date.now() - previous.timestamp < 15000) return;
        }
        lastSharedRef.current = { latitude, longitude, timestamp: Date.now() };
        try {
          await sendDirectMessage(guide.id, {
            kind: 'location',
            content: `${currentUser.name || 'Người dùng'} đã chia sẻ vị trí hiện tại`,
            latitude,
            longitude,
          }, travelerId);
          setLocationStatus(`${t?.chatLocationActive || 'Đã chia sẻ vị trí'} • ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
          await refreshMessages();
        } catch (error) {
          setIsSharingLocation(false);
          setLocationStatus(t?.chatLocationError || 'Không thể chia sẻ vị trí');
          setErrorMessage(error.message || 'Không gửi được vị trí.');
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
        setIsSharingLocation(false);
        setLocationStatus(t?.chatLocationError || 'Không thể lấy vị trí, vui lòng thử lại');
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 1000 }
    );
  };

  const displayMessages = messages.length
    ? messages
    : [{
        id: 'welcome',
        role: 'guide',
        kind: 'text',
        content: currentUser
          ? `Bắt đầu trò chuyện với ${guide.name}. Tin nhắn và vị trí sẽ được lưu trên máy chủ.`
          : `Đăng nhập để trò chuyện trực tiếp với ${guide.name}.`,
        timestamp: new Date().toISOString(),
      }];

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/45 p-3 sm:p-6">
      <div className="w-full max-w-2xl rounded-[28px] border border-emerald-100 bg-white shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold">{t?.chatDirectTitle || 'Chat trực tiếp với'} {guide?.name}</p>
              <p className="text-[11px] text-emerald-100">{t?.chatGuideOnline || 'Tin nhắn đồng bộ với máy chủ'}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10 transition" aria-label="Đóng chat">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="h-[420px] overflow-y-auto bg-emerald-50/20 p-4 space-y-3">
          {displayMessages.map((message) => {
            const isGuide = message.role !== 'user';
            return (
              <div key={message.id} className={`flex ${isGuide ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2.5 shadow-sm ${isGuide ? 'bg-white text-slate-700 border border-emerald-100' : 'bg-emerald-600 text-white'}`}>
                  {message.kind === 'location' ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 font-medium">
                        <MapPin className="w-4 h-4" />
                        <span>{message.content}</span>
                      </div>
                      <a
                        href={message.mapsUrl || buildMapsUrl(message.coords?.latitude, message.coords?.longitude)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-emerald-700/10 px-2.5 py-1 text-[11px] underline"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Mở vị trí trên bản đồ
                      </a>
                    </div>
                  ) : message.kind === 'offer' ? (
                    <div className="space-y-2">
                      <p className="flex items-center gap-2 font-bold">
                        <Handshake className="h-4 w-4" /> Đề xuất thương lượng
                      </p>
                      <p className="text-sm">{message.content}</p>
                      <p className="text-sm">
                        {new Intl.NumberFormat('vi-VN').format(message.offer?.amountVnd || 0)}₫/giờ · {message.offer?.hours} giờ
                      </p>
                      <p className="text-xs">
                        {message.offer?.startDate ? new Date(message.offer.startDate).toLocaleString('vi-VN') : ''}
                      </p>
                      {message.offer?.status === 'accepted' ? (
                        <p className="text-xs font-semibold">Đã thống nhất · Mã lịch hẹn {message.offer.bookingId?.slice(-8).toUpperCase()}</p>
                      ) : message.senderId !== currentUser?.id && message.offer?.status === 'open' ? (
                        <div className="space-y-2 border-t border-slate-100 pt-2">
                          <input
                            type="tel"
                            value={acceptPhone}
                            onChange={(event) => setAcceptPhone(event.target.value)}
                            required
                            minLength={8}
                            maxLength={20}
                            placeholder="Số điện thoại liên hệ"
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                          />
                          <button
                            type="button"
                            disabled={busyOfferId === message.id || acceptPhone.trim().length < 8}
                            onClick={() => handleAcceptOffer(message)}
                            className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                          >
                            {busyOfferId === message.id ? 'Đang xác nhận...' : 'Đồng ý giá và lịch'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">Chờ bên kia phản hồi đề xuất.</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm leading-6 whitespace-pre-wrap">{message.content}</p>
                  )}
                  <p className={`text-[10px] mt-1 ${isGuide ? 'text-slate-400' : 'text-emerald-100'}`}>
                    {formatTime(message.timestamp)}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-emerald-100 bg-white px-3 py-3 flex flex-col gap-2">
          {errorMessage && <p role="alert" className="text-xs text-rose-600">{errorMessage}</p>}
          {currentUser ? (
            <>
              <div className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50/70 px-3 py-2">
                <div className="flex items-center gap-2 text-sm text-emerald-800">
                  <MapPin className="w-4 h-4" />
                  <span>{locationStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleLocationShare}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${isSharingLocation ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-700 border border-emerald-200'}`}
                >
                  {isSharingLocation ? (t?.chatLocationStop || 'Dừng chia sẻ') : (t?.chatLocationShare || 'Chia sẻ vị trí')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setOfferFormOpen((open) => !open)}
                className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800"
              >
                <Handshake size={15} /> {offerFormOpen ? 'Đóng đề xuất' : 'Đề xuất giá và lịch'}
              </button>
              {offerFormOpen && (
                <form onSubmit={handleSendOffer} className="grid gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-600">
                    Giá/giờ (VND)
                    <input
                      type="number"
                      min="50000"
                      max="10000000"
                      step="10000"
                      required
                      value={offerAmount}
                      onChange={(event) => setOfferAmount(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm text-slate-800"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Ngày và giờ
                    <input
                      type="datetime-local"
                      required
                      min={getDefaultOfferDate()}
                      value={offerStartDate}
                      onChange={(event) => setOfferStartDate(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm text-slate-800"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Số giờ
                    <input
                      type="number"
                      min="1"
                      max="24"
                      required
                      value={offerHours}
                      onChange={(event) => setOfferHours(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm text-slate-800"
                    />
                  </label>
                  <button type="submit" className="rounded-xl bg-emerald-700 px-3 py-2 text-sm font-bold text-white sm:col-span-3">
                    Gửi đề xuất để thương lượng
                  </button>
                </form>
              )}
              <form onSubmit={handleSend} className="flex items-center gap-2">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={t?.chatDirectPlaceholder || 'Nhập tin nhắn...'}
                  maxLength={2000}
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                />
                <button type="submit" className="rounded-2xl bg-emerald-600 p-2.5 text-white shadow-sm">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <button type="button" onClick={onRequestLogin} className="w-full rounded-2xl bg-emerald-600 py-3 font-semibold text-white">
              Đăng nhập để chat và chia sẻ GPS
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
