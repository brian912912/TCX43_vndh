import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Trash2, Sparkles } from 'lucide-react';
import { clearAiChatHistory, getAiChatHistory, sendAiChatMessage } from './services/api';

const QUICK_PROMPTS = [
  'Làm thế nào để tìm hướng dẫn viên?',
  'Cách đăng ký tài khoản hướng dẫn viên?',
  'Làm sao để đặt lịch tour?',
  'Tôi muốn thuê HDV tại TP. Hồ Chí Minh'
];

function createWelcomeMessage() {
  return {
    id: 'welcome',
    role: 'model',
    content: 'Xin chào! Tôi là Trợ lý AI của Global Friend. Tôi có thể giúp gì cho bạn trong việc tìm kiếm hướng dẫn viên, đăng ký tài khoản hay lập kế hoạch chuyến đi hôm nay?',
    timestamp: new Date().toISOString(),
  };
}

function createChatSessionId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    bytes.forEach((_, index) => {
      bytes[index] = Math.floor(Math.random() * 256);
    });
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export default function Chatbox() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => {
    return [createWelcomeMessage()];
  });
  const [sessionId] = useState(() => {
    let saved = localStorage.getItem('gf_chat_session_id');
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(saved || '')) {
      saved = createChatSessionId();
      localStorage.setItem('gf_chat_session_id', saved);
    }
    return saved;
  });
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [chatError, setChatError] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let isCurrent = true;
    getAiChatHistory(sessionId)
      .then((history) => {
        if (!isCurrent) return;
        setMessages(history.length > 0
          ? history.map((message, index) => ({ ...message, id: `${message.timestamp}-${index}` }))
          : [createWelcomeMessage()]);
        setChatError('');
      })
      .catch((error) => {
        if (isCurrent) setChatError(error.message || 'Không thể tải lịch sử trò chuyện.');
      })
      .finally(() => {
        if (isCurrent) setIsLoadingHistory(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [isOpen, messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSend = async (textToSend) => {
    const text = textToSend || inputValue.trim();
    if (!text) return;

    if (!textToSend) {
      setInputValue('');
    }

    const newUserMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    };

    setMessages((previous) => [...previous, newUserMessage]);
    setIsLoading(true);
    setChatError('');

    try {
      const data = await sendAiChatMessage(sessionId, text);

      setMessages(prev => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'model',
          content: data.reply,
          timestamp: new Date().toISOString()
        }
      ]);
    } catch (error) {
      console.error('Chat error:', error);
      setChatError(error.message || 'Không thể kết nối với dịch vụ AI. Vui lòng thử lại sau.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    if (window.confirm('Bạn có chắc chắn muốn xóa lịch sử cuộc trò chuyện này?')) {
      clearAiChatHistory(sessionId)
        .then(() => {
          setMessages([createWelcomeMessage()]);
          setChatError('');
        })
        .catch((error) => {
          setChatError(error.message || 'Không thể xóa lịch sử trò chuyện.');
        });
    }
  };

  return (
    <>
      {/* 1. Nút bong bóng chat (Floating Chat Bubble) */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-2xl hover:scale-110 active:scale-95 transition-all duration-300 group focus:outline-none focus:ring-4 focus:ring-emerald-200"
        title="Trợ lý AI tư vấn"
      >
        {isOpen ? (
          <X className="w-6 h-6 transition-transform duration-300 rotate-90" />
        ) : (
          <div className="relative">
            <MessageCircle className="w-7 h-7" />
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-400 border-2 border-white"></span>
            </span>
          </div>
        )}
      </button>

      {/* 2. Khung cửa sổ trò chuyện (Chat Window) */}
      <div
        className={`fixed bottom-24 right-6 z-50 w-[380px] sm:w-[400px] h-[550px] flex flex-col bg-white border border-emerald-100 rounded-[28px] shadow-2xl overflow-hidden transition-all duration-300 origin-bottom-right ${
          isOpen
            ? 'scale-100 opacity-100 pointer-events-auto'
            : 'scale-90 opacity-0 pointer-events-none'
        }`}
      >
        {/* Tiêu đề Khung Chat */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-5 py-4 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-sm leading-tight tracking-wide">
                Global Friend AI
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-green-400 inline-block animate-pulse"></span>
                <span className="text-[10px] text-emerald-100 font-medium">Trực tuyến</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearChat}
              disabled={isLoading || isLoadingHistory}
              className="p-1.5 rounded-full hover:bg-white/10 text-emerald-100 hover:text-white transition duration-200 disabled:opacity-50"
              title="Xóa lịch sử chat"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/10 text-emerald-100 hover:text-white transition duration-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Nội dung tin nhắn */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-emerald-50/20 scrollbar-thin scrollbar-thumb-emerald-200">
          {messages.map((msg) => {
            const isBot = msg.role === 'model';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isBot ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[85%] px-4 py-3 rounded-2xl text-[13.5px] leading-relaxed shadow-sm font-sans whitespace-pre-wrap ${
                    isBot
                      ? 'bg-white text-slate-700 rounded-tl-none border border-emerald-50'
                      : 'bg-emerald-600 text-white rounded-tr-none'
                  }`}
                >
                  {msg.content}
                </div>
                <span className="text-[9px] text-slate-400/80 mt-1 px-1">
                  {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </span>
              </div>
            );
          })}

          {/* Hiệu ứng Đang nhập... */}
          {isLoading && (
            <div className="flex flex-col items-start">
              <div className="bg-white text-slate-700 px-4 py-3 rounded-2xl rounded-tl-none border border-emerald-50 shadow-sm flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Khung gợi ý nhanh */}
        {messages.length <= 2 && !isLoadingHistory && (
          <div className="px-4 py-2 border-t border-emerald-100 bg-white">
            <p className="text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Gợi ý câu hỏi:</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(prompt)}
                  disabled={isLoading || isLoadingHistory}
                  className="text-xs bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 rounded-xl border border-emerald-100/50 hover:border-emerald-200 transition-all duration-200 text-left font-medium active:scale-95 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Form nhập tin nhắn */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-white border-t border-emerald-100 flex items-center gap-2"
        >
          {chatError && (
            <p role="alert" className="absolute bottom-[68px] left-3 right-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 shadow-sm">
              {chatError}
            </p>
          )}
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={isLoading || isLoadingHistory}
            placeholder="Nhập tin nhắn để tư vấn..."
            className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition duration-200 font-sans"
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md active:scale-95 disabled:opacity-40 disabled:scale-100 transition duration-200 flex items-center justify-center"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </>
  );
}
