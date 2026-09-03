import { useEffect, useRef, useState } from 'react';
import { X, Send, MapPin, Navigation, Sparkles } from 'lucide-react';

function buildMapsUrl(lat, lng) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

function formatTime(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

export default function DirectChatPanel({ guide, onClose, currentUser, t }) {
  const welcomeText = (
    t?.chatDirectWelcome ||
    '{name} sẽ hỗ trợ bạn trao đổi lịch trình, địa điểm và các yêu cầu du lịch trong thời gian thực.'
  ).replace('{name}', guide?.name || '');

  const [messages, setMessages] = useState(() => {
    if (!guide?.id) return [];
    const saved = localStorage.getItem(`gf_direct_chat_${guide.id}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (error) {
        console.error('Failed to parse direct chat history:', error);
      }
    }

    return [
      {
        id: `welcome-${guide.id}`,
        role: 'guide',
        content: welcomeText,
        timestamp: new Date().toISOString()
      }
    ];
  });

  const [draft, setDraft] = useState('');
  const [isSharingLocation, setIsSharingLocation] = useState(false);
  const [locationStatus, setLocationStatus] = useState(
    t?.chatDirectUnshared || 'Chưa chia sẻ vị trí'
  );
  const messagesEndRef = useRef(null);
  const watchIdRef = useRef(null);
  const lastSharedRef = useRef(null);

  useEffect(() => {
    if (!guide?.id) return;
    localStorage.setItem(`gf_direct_chat_${guide.id}`, JSON.stringify(messages));
  }, [guide?.id, messages]);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleSend = (event) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMessage]);
    setDraft('');

    const replyText = (
      t?.chatDirectReply ||
      '{name} đã nhận tin nhắn và sẽ phản hồi ngay trong cuộc trò chuyện này.'
    ).replace('{name}', guide?.name || '');

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `guide-${Date.now()}`,
          role: 'guide',
          content: replyText,
          timestamp: new Date().toISOString()
        }
      ]);
    }, 400);
  };

  const handleLocationError = (error) => {
    let nextStatus = t?.chatLocationError || 'Không thể lấy vị trí, vui lòng thử lại';

    if (error?.code === 1) {
      nextStatus = t?.chatDirectPermissionDenied || 'Bạn đã từ chối quyền truy cập vị trí. Hãy bật lại trong trình duyệt.';
    } else if (error?.code === 2) {
      nextStatus = t?.chatDirectLocUnavailable || 'Không thể xác định vị trí hiện tại. Hãy thử lại sau.';
    } else if (error?.code === 3) {
      nextStatus = t?.chatDirectLocTimeout || 'Đã hết thời gian lấy vị trí. Hãy thử lại.';
    }

    setIsSharingLocation(false);
    setLocationStatus(nextStatus);
  };

  const handleToggleLocationShare = () => {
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
      (position) => {
        const { latitude, longitude } = position.coords;
        const key = `${latitude.toFixed(5)}:${longitude.toFixed(5)}`;
        if (lastSharedRef.current === key) return;
        lastSharedRef.current = key;

        const mapsUrl = buildMapsUrl(latitude, longitude);
        const locShareUserMsg = (t?.chatDirectUserShareLoc || '{name} đã chia sẻ vị trí hiện tại').replace('{name}', currentUser?.name || 'You');

        const locationMessage = {
          id: `location-${Date.now()}`,
          role: 'user',
          kind: 'location',
          content: locShareUserMsg,
          coords: { latitude, longitude },
          mapsUrl,
          timestamp: new Date().toISOString()
        };

        setMessages((prev) => [...prev, locationMessage]);
        setLocationStatus(`${t?.chatLocationActive || 'Đang chia sẻ vị trí'} • ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      },
      handleLocationError,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 1000 }
    );
  };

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
              <p className="text-[11px] text-emerald-100">{t?.chatGuideOnline || 'Hướng dẫn viên đang trực tuyến'}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10 transition" aria-label="Đóng chat">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="h-[420px] overflow-y-auto bg-emerald-50/20 p-4 space-y-3">
          {messages.map((message) => {
            const isGuide = message.role === 'guide';
            return (
              <div key={message.id} className={`flex ${isGuide ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2.5 shadow-sm ${isGuide ? 'bg-white text-slate-700 border border-emerald-100' : 'bg-emerald-600 text-white'}`}>
                  {message.kind === 'location' ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 font-medium">
                        <MapPin className="w-4 h-4" />
                        <span>{message.content}</span>
                      </div>
                      <a href={message.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-1 text-[11px] underline">
                        <Navigation className="w-3.5 h-3.5" />
                        {t?.chatDirectOpenMap || 'Mở vị trí trên bản đồ'}
                      </a>
                    </div>
                  ) : (
                    <p className="text-sm leading-6 whitespace-pre-wrap">{message.content}</p>
                  )}
                  <p className={`text-[10px] mt-1 ${isGuide ? 'text-slate-400' : 'text-emerald-100'}`}>{formatTime(message.timestamp)}</p>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-emerald-100 bg-white px-3 py-3 flex flex-col gap-2">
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

          <form onSubmit={handleSend} className="flex items-center gap-2">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t?.chatDirectPlaceholder || 'Nhập tin nhắn...'}
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
            />
            <button type="submit" className="rounded-2xl bg-emerald-600 p-2.5 text-white shadow-sm">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
