const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Format message history for Gemini API.
 * Gemini API requires:
 * 1. First item in contents must have role 'user'
 * 2. Roles must strictly alternate: user -> model -> user -> model
 * 3. Text parts must not be empty
 */
function formatGeminiContents(messages) {
  if (!Array.isArray(messages)) return [];

  const formatted = [];
  let lastRole = null;

  messages.forEach((msg) => {
    if (!msg || !msg.content || typeof msg.content !== 'string' || !msg.content.trim()) {
      return;
    }

    const role = msg.role === 'user' ? 'user' : 'model';

    // Gemini API requires the first message to be 'user'
    if (formatted.length === 0 && role === 'model') {
      return;
    }

    if (role === lastRole) {
      // Merge consecutive messages of the same role
      formatted[formatted.length - 1].parts[0].text += `\n${msg.content.trim()}`;
    } else {
      formatted.push({
        role: role,
        parts: [{ text: msg.content.trim() }]
      });
      lastRole = role;
    }
  });

  return formatted;
}

/**
 * Intelligent Fallback Engine for Global Friend when Gemini API is unavailable or unconfigured.
 * Supports both Vietnamese (vi) and English (en).
 */
function generateFallbackReply(userText, language = 'vi') {
  const query = (userText || '').toLowerCase().trim();
  const isEn = language === 'en' || /[a-z]/.test(query) && !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/.test(query);

  if (isEn) {
    // 1. Finding & Hiring Guides (EN)
    if (query.includes('find') || query.includes('hire') || query.includes('guide') || query.includes('companion') || query.includes('tour')) {
      if (query.includes('ho chi minh') || query.includes('hcm') || query.includes('saigon')) {
        return `🌟 **Tour Guides in Ho Chi Minh City on Global Friend:**\n\nYou can easily search and explore local verified guides in HCMC directly on our home page.\n\n📌 **Steps to find a guide:**\n1. Use the top search bar and select "Ho Chi Minh".\n2. Filter by languages (English, French, Japanese...), hourly rate, or ratings.\n3. View profile details, reviews, and click **"Direct Chat"** or **"Book a Meeting"**.\n\nWould you like any extra tips on sightseeing spots in Saigon?`;
      }
      if (query.includes('hanoi') || query.includes('hn')) {
        return `🏛️ **Tour Guides in Hanoi:**\n\nGlobal Friend features expert local guides with deep knowledge of Hanoi's 36 Old Quarter streets and rich culinary culture!\n\n📌 **How to book:**\n1. Select "Hanoi" in the location search bar.\n2. Choose a verified guide that fits your needs.\n3. Click **"Book a Meeting"** to confirm your travel itinerary.`;
      }
      if (query.includes('da nang') || query.includes('hoi an') || query.includes('phu quoc')) {
        return `🏖️ **Guides in Popular Destinations:**\n\nWe have experienced local hosts in Da Nang, Hoi An, Phu Quoc, Hue, Nha Trang, and more.\n\n👉 Head over to the **"Featured Companions"** section on our home page to connect with top-rated guides!`;
      }
      return `🔍 **How to Find and Hire a Local Guide?**\n\nOn **Global Friend**, you can connect with a local guide in 3 easy steps:\n\n1️⃣ **Search**: Use destination, language, and budget filters on the home page.\n2️⃣ **Review Profiles**: Check guest reviews, sample itineraries, and guide specialties.\n3️⃣ **Connect & Book**: Chat directly with your host to agree on details and book securely.`;
    }

    // 2. Account Registration (EN)
    if (query.includes('register') || query.includes('sign up') || query.includes('account') || query.includes('join') || query.includes('become')) {
      if (query.includes('guide') || query.includes('host')) {
        return `💼 **Become a Local Guide on Global Friend:**\n\nWant to share your local culture and earn income on your own schedule?\n\n📌 **Registration Steps:**\n1. Click **"Sign up now"** on the top navigation bar.\n2. Select **"Local guide (hosting tours)"** as your role.\n3. Complete your personal details, upload certificates/ID, and set up your profile.\n4. Once verified (KYC), your profile goes live to welcome travelers!`;
      }
      return `📝 **Global Friend Registration Guide:**\n\nOur platform supports 2 user roles:\n• **Traveler (Tourist)**: Quick email signup to find local guides and book trips.\n• **Local Guide**: Create your tour hosting profile and manage bookings.\n\n👉 Click **"Sign up now"** at the top right corner to get started!`;
    }

    // 3. Booking & Payment (EN)
    if (query.includes('book') || query.includes('price') || query.includes('cost') || query.includes('pay') || query.includes('payment')) {
      return `💳 **Booking & Payment on Global Friend:**\n\n• **Rates**: Guide hourly rates are transparently displayed on each companion's profile.\n• **Secure Payments**: Funds are held safely online and released to your guide after the trip is successfully completed.\n• **Flexibility**: Enjoy clear cancellation policies that protect traveler rights.`;
    }

    // 4. Greetings (EN)
    if (query.includes('hi') || query.includes('hello') || query.includes('hey') || query.includes('who are you')) {
      return `👋 **Hello! I am your Global Friend AI Assistant.**\n\nI can help you with:\n1. 🔍 Finding & hiring trusted local guides.\n2. 📝 Account registration for Travelers and Tour Guides.\n3. 🗺️ Travel itineraries & local food recommendations.\n\nHow can I assist your travel plans today?`;
    }

    // 5. Thanks (EN)
    if (query.includes('thanks') || query.includes('thank you')) {
      return `😊 **My pleasure to assist you!**\n\nHave an amazing journey and unforgettable memories with **Global Friend**. Feel free to ask if you need anything else! 🎉`;
    }

    // 6. Default Fallback (EN)
    return `🤖 **Global Friend AI Assistant:**\n\nThank you for reaching out! **Global Friend** connects travelers directly with friendly local guides.\n\n💡 **You can ask me about:**\n• *"How do I find a guide in Ho Chi Minh City/Hanoi?"*\n• *"How to register as a local guide"* \n• *"Booking and payment process"* \n• *"Must-visit local travel spots"*\n\nLet me know how I can help!`;
  }

  // --- VIETNAMESE FALLBACK ---
  // 1. Tìm kiếm và Thuê Hướng dẫn viên (VI)
  if (query.includes('tìm') || query.includes('thuê') || query.includes('hdv') || query.includes('hướng dẫn viên') || query.includes('người dẫn đường')) {
    if (query.includes('hồ chí minh') || query.includes('tphcm') || query.includes('sài gòn') || query.includes('sg')) {
      return `🌟 **Hướng dẫn viên tại TP. Hồ Chí Minh trên Global Friend:**\n\nBạn có thể dễ dàng tìm kiếm và xem danh sách các Hướng Dẫn Viên địa phương tại TP.HCM trên trang chủ của chúng tôi.\n\n📌 **Các bước tìm HDV:**\n1. Sử dụng thanh tìm kiếm ở đầu trang, nhập "Hồ Chí Minh".\n2. Lọc theo ngôn ngữ (Tiếng Anh, Tiếng Nhật, Tiếng Hàn...), mức giá hoặc xếp hạng.\n3. Xem chi tiết hồ sơ, đánh giá từ du khách khác và bấm **"Chat trực tiếp"** hoặc **"Đặt lịch"**.\n\nBạn có cần tôi hỗ trợ thông tin gì thêm về địa điểm tham quan ở TP.HCM không?`;
    }
    if (query.includes('hà nội') || query.includes('hn')) {
      return `🏛️ **Hướng dẫn viên tại Hà Nội:**\n\nGlobal Friend có nhiều HDV am hiểu sâu sắc về văn hóa 36 phố phường và ẩm thực Hà Thành!\n\n📌 **Cách đặt lịch:**\n1. Chọn thành phố "Hà Nội" tại thanh tìm kiếm trên website.\n2. Chọn HDV có chứng chỉ chuyên nghiệp phù hợp với nhu cầu của bạn.\n3. Bấm **"Gửi yêu cầu đặt lịch"** để chốt thời gian và hành trình.`;
    }
    if (query.includes('đà nẵng') || query.includes('hội an') || query.includes('phú quốc')) {
      return `🏖️ **Hướng dẫn viên tại các điểm du lịch nổi tiếng:**\n\nChúng tôi có đội ngũ HDV tại Đà Nẵng, Hội An, Phú Quốc, Huế, Nha Trang... am hiểu địa phương và luôn sẵn sàng đồng hành cùng bạn.\n\n👉 Hãy vào mục **"Bạn Đồng Hành Nổi Bật"** trên trang chủ để khám phá các HDV xuất sắc nhất nhé!`;
    }
    return `🔍 **Làm thế nào để tìm và thuê Hướng Dẫn Viên?**\n\nTrên nền tảng **Global Friend**, bạn có thể tìm HDV chỉ với 3 bước đơn giản:\n\n1️⃣ **Tìm kiếm**: Sử dụng bộ lọc Điểm đến, Ngôn ngữ, Giá cả trên trang chủ.\n2️⃣ **Xem Hồ sơ**: Đọc đánh giá (reviews), xem lịch trình mẫu và kinh nghiệm của từng HDV.\n3️⃣ **Kết nối & Đặt lịch**: Nhắn tin trực tiếp với HDV để thống nhất lịch trình và đặt tour an toàn qua hệ thống.`;
  }

  // 2. Đăng ký tài khoản (Tour Guide & Tourist) (VI)
  if (query.includes('đăng ký') || query.includes('tạo tài khoản') || query.includes('trở thành') || query.includes('đăng kí')) {
    if (query.includes('hdv') || query.includes('hướng dẫn viên') || query.includes('guide')) {
      return `💼 **Trở thành Hướng Dẫn Viên trên Global Friend:**\n\nBạn muốn chia sẻ vẻ đẹp địa phương và tạo thêm thu nhập? Hãy đăng ký làm HDV ngay!\n\n📌 **Các bước đăng ký:**\n1. Bấm nút **"Đăng ký ngay"** ở góc phải thanh menu.\n2. Chọn vai trò **"Hướng dẫn viên bản địa (Đón khách/Dẫn tour)"**.\n3. Điền thông tin cá nhân, tải lên chứng chỉ/thẻ HDV (nếu có) và hình ảnh giới thiệu.\n4. Sau khi hoàn tất xác minh (KYC), hồ sơ của bạn sẽ được kích hoạt để tiếp nhận du khách!`;
    }
    return `📝 **Hướng dẫn Đăng ký Tài khoản Global Friend:**\n\nNền tảng hỗ trợ 2 vai trò người dùng:\n• **Du khách (Tourist)**: Đăng ký nhanh bằng Email để tìm kiếm HDV và đặt lịch chuyến đi.\n• **Hướng dẫn viên (Tour Guide)**: Đăng ký tạo hồ sơ dịch vụ hướng dẫn du lịch.\n\n👉 Bấm nút **"Đăng ký ngay"** phía trên góc phải màn hình để bắt đầu ngay!`;
  }

  // 3. Đặt lịch & Thanh toán (VI)
  if (query.includes('đặt lịch') || query.includes('đặt tour') || query.includes('thanh toán') || query.includes('giá') || query.includes('chi phí')) {
    return `💳 **Đặt lịch & Thanh toán trên Global Friend:**\n\n• **Bảng giá dịch vụ**: Giá thuê HDV được niêm yết rõ ràng theo giờ hoặc theo ngày trên hồ sơ của từng HDV.\n• **Quy trình thanh toán**: Bạn thanh toán an toàn qua cổng trực tuyến của hệ thống. Tiền chỉ được chuyển cho HDV sau khi chuyến đi hoàn thành tốt đẹp.\n• **Hủy lịch**: Chính sách hoàn hủy linh hoạt giúp bảo vệ quyền lợi của du khách.`;
  }

  // 4. Chào hỏi & Xã giao (VI)
  if (query.includes('xin chào') || query.includes('chào') || query.includes('hi') || query.includes('hello') || query.includes('bạn là ai')) {
    return `👋 **Xin chào! Tôi là Trợ lý AI của Global Friend.**\n\nTôi sẵn sàng tư vấn cho bạn về:\n1. 🔍 Tìm kiếm & thuê Hướng dẫn viên bản địa am hiểu.\n2. 📝 Đăng ký tài khoản Tourist hoặc Tour Guide.\n3. 🗺️ Gợi ý lịch trình du lịch & trải nghiệm ẩm thực độc đáo.\n\nBạn cần tôi hỗ trợ thông tin gì hôm nay?`;
  }

  // 5. Cảm ơn (VI)
  if (query.includes('cảm ơn') || query.includes('thanks') || query.includes('thank you') || query.includes('cám ơn')) {
    return `😊 **Rất hân hạnh được hỗ trợ bạn!**\n\nChúc bạn có những chuyến đi tuyệt vời và nhiều trải nghiệm đáng nhớ cùng **Global Friend**. Nếu cần thêm thông tin gì, đừng ngần ngại hỏi tôi nhé! 🎉`;
  }

  // 6. Phản hồi mặc định tổng quan (VI)
  return `🤖 **Global Friend AI Assistant:**\n\nCảm ơn câu hỏi của bạn! **Global Friend** là nền tảng kết nối du khách trực tiếp với các Hướng dẫn viên địa phương thân thiện.\n\n💡 **Bạn có thể hỏi tôi về:**\n• *"Làm sao để tìm HDV tại TP.HCM/Hà Nội?"*\n• *"Cách đăng ký làm Hướng dẫn viên"* \n• *"Quy trình đặt lịch và thanh toán"* \n• *"Gợi ý điểm du lịch hấp dẫn"*\n\nHãy cho tôi biết bạn đang quan tâm tới thông tin nào nhé!`;
}

/**
 * POST /api/chat
 */
async function chatWithAI(req, res, next) {
  const { messages, language = 'vi' } = req.body || {};

  try {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ message: "Messages history is required." });
    }

    // Get the latest user query
    const lastUserMsg = messages.slice().reverse().find(m => m.role === 'user')?.content || '';

    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    const isValidKeyFormat = apiKey && apiKey.length > 20 && !apiKey.includes('your_gemini_api_key');

    // If API key is available, proceed to call Gemini API
    if (isValidKeyFormat) {
      try {
        const isEnglishMode = language === 'en';
        const languageInstruction = isEnglishMode 
          ? "CRITICAL: The current interface language selected by the user is ENGLISH. You MUST reply exclusively in ENGLISH."
          : "Trả lời bằng ngôn ngữ người dùng sử dụng (tiếng Việt hoặc tiếng Anh).";

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: "gemini-1.5-flash",
          systemInstruction: `Bạn là trợ lý AI (Global Friend AI Assistant) chuyên tư vấn khách hàng của trang web "Global Friend".
Global Friend là nền tảng kết nối khách du lịch (Tourist) với hướng dẫn viên bản địa (Tour Guide).
Nhiệm vụ của bạn là:
1. Tư vấn và giải đáp các thắc mắc của khách du lịch về cách tìm kiếm, liên hệ, đặt lịch với hướng dẫn viên.
2. Hướng dẫn người dùng đăng ký/đăng nhập (du khách chọn vai trò Tourist, hướng dẫn viên chọn vai trò Tour Guide).
3. Đưa ra gợi ý du lịch, ẩm thực, văn hóa địa phương thân thiện và bổ ích.
4. Giọng điệu thân thiện, chu đáo, nhiệt tình, lịch sự. Trả lời ngắn gọn, súc tích, trình bày đẹp mắt có biểu tượng emoji.
${languageInstruction}`
        });

        const contents = formatGeminiContents(messages.slice(-10));

        if (contents.length > 0) {
          const result = await model.generateContent({ contents });
          const response = await result.response;
          const replyText = response.text();

          if (replyText && replyText.trim()) {
            return res.status(200).json({
              reply: replyText.trim(),
              isFallback: false
            });
          }
        }
      } catch (geminiError) {
        console.warn("Gemini API call failed or encountered error. Switching seamlessly to Fallback Engine:", geminiError.message || geminiError);
      }
    } else {
      console.warn("GEMINI_API_KEY is not configured or invalid. Using Intelligent Fallback AI Engine.");
    }

    // Automatically fall back to Intelligent Fallback AI Engine
    const fallbackReply = generateFallbackReply(lastUserMsg, language);
    return res.status(200).json({
      reply: fallbackReply,
      isFallback: true
    });

  } catch (error) {
    console.error("Critical error in chatWithAI controller:", error);
    const fallbackReply = generateFallbackReply('', language);
    return res.status(200).json({
      reply: fallbackReply,
      isFallback: true
    });
  }
}

module.exports = { chatWithAI };
