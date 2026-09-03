import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Trash2, Sparkles } from 'lucide-react';
import { translations } from './translations';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5003/api';

export default function Chatbox({ t, language = 'vi' }) {
  const activeT = t || translations[language] || translations.vi;
  const [isOpen, setIsOpen] = useState(false);

  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('gf_chat_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('Error parsing chat history:', e);
      }
    }
    return [
      {
        id: 'welcome',
        role: 'model',
        content: activeT.chatWelcome,
        timestamp: new Date().toISOString()
      }
    ];
  });

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Update initial welcome message when language changes if chat hasn't progressed much
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            ...prev[0],
            content: activeT.chatWelcome
          }
        ];
      }
      return prev;
    });
  }, [language, activeT.chatWelcome]);

  useEffect(() => {
    localStorage.setItem('gf_chat_history', JSON.stringify(messages));
  }, [messages]);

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

    const updatedHistory = [...messages, newUserMessage];
    setMessages(updatedHistory);
    setIsLoading(true);

    try {
      const apiMessages = updatedHistory.map((msg) => ({
        role: msg.role,
        content: msg.content
      }));

      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: apiMessages,
          language
        })
      });

      if (!response.ok) {
        throw new Error(activeT.chatBotNoReply || 'Không thể kết nối với máy chủ AI.');
      }

      const data = await response.json();

      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'model',
          content: data.reply || activeT.chatBotNoReply,
          isError: data.error || false,
          timestamp: new Date().toISOString()
        }
      ]);
    } catch (error) {
      console.error('Chat error:', error);
      const isNetworkError =
        error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError');
      const errorMessage = isNetworkError
        ? activeT.chatErrorBackend
        : activeT.chatErrorGeneric;

      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'model',
          content: errorMessage,
          isError: true,
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    if (window.confirm(activeT.chatClearHistoryConfirm)) {
      const initialMessage = [
        {
          id: 'welcome',
          role: 'model',
          content: activeT.chatWelcome,
          timestamp: new Date().toISOString()
        }
      ];
      setMessages(initialMessage);
      localStorage.setItem('gf_chat_history', JSON.stringify(initialMessage));
    }
  };

  const quickPrompts = activeT.chatQuickPrompts || [
    'Làm thế nào để tìm hướng dẫn viên?',
    'Cách đăng ký tài khoản hướng dẫn viên?',
    'Làm sao để đặt lịch tour?',
    'Tôi muốn thuê HDV tại TP. Hồ Chí Minh'
  ];

  return (
    <>
      {/* 1. Floating Chat Bubble Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-2xl hover:scale-110 active:scale-95 transition-all duration-300 group focus:outline-none focus:ring-4 focus:ring-emerald-200"
        title={activeT.chatBubbleTitle || 'Trợ lý AI tư vấn'}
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

      {/* 2. Chat Window Panel */}
      <div
        className={`fixed bottom-24 right-6 z-50 w-[380px] sm:w-[400px] h-[550px] flex flex-col bg-white border border-emerald-100 rounded-[28px] shadow-2xl overflow-hidden transition-all duration-300 origin-bottom-right ${
          isOpen
            ? 'scale-100 opacity-100 pointer-events-auto'
            : 'scale-90 opacity-0 pointer-events-none'
        }`}
      >
        {/* Chat Window Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-5 py-4 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-sm leading-tight tracking-wide">
                {activeT.chatTitle || 'Global Friend AI'}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-green-400 inline-block animate-pulse"></span>
                <span className="text-[10px] text-emerald-100 font-medium">
                  {activeT.chatStatusOnline || 'Trực tuyến'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleClearChat}
              className="p-1.5 rounded-full hover:bg-white/10 text-emerald-100 hover:text-white transition duration-200"
              title={activeT.chatClearHistoryTitle || 'Xóa lịch sử chat'}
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

        {/* Message Container */}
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
                  {msg.timestamp
                    ? new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    : ''}
                </span>
              </div>
            );
          })}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex flex-col items-start">
              <div className="bg-white text-slate-700 px-4 py-3 rounded-2xl rounded-tl-none border border-emerald-50 shadow-sm flex items-center gap-1">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce"
                  style={{ animationDelay: '0ms' }}
                ></span>
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce"
                  style={{ animationDelay: '150ms' }}
                ></span>
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce"
                  style={{ animationDelay: '300ms' }}
                ></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Prompts */}
        {messages.length <= 2 && (
          <div className="px-4 py-2 border-t border-emerald-100 bg-white">
            <p className="text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">
              {activeT.chatQuickPromptTitle || 'Gợi ý câu hỏi:'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(prompt)}
                  className="text-xs bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 rounded-xl border border-emerald-100/50 hover:border-emerald-200 transition-all duration-200 text-left font-medium active:scale-95"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-white border-t border-emerald-100 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={isLoading}
            placeholder={activeT.chatInputPlaceholder || 'Nhập tin nhắn để tư vấn...'}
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
