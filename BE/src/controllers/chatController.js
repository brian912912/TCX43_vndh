const { GoogleGenerativeAI } = require("@google/generative-ai");

async function chatWithAI(req, res, next) {
  const { messages } = req.body || {};

  try {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ message: "Messages history is required." });
    }

    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();

    if (!apiKey || apiKey === "your_gemini_api_key_here" || apiKey.trim() === "") {
      console.error("GEMINI_API_KEY is not configured or invalid. Gemini AI requires a valid API key.");
      return res.status(500).json({
        message: "Gemini AI is not available because the API key is not configured or invalid.",
        error: true
      });
    }

    // Khởi tạo Gemini AI
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Sử dụng model gemini-1.5-flash tốc độ cao và chi phí thấp
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      systemInstruction: `Bạn là trợ lý AI (Global Friend AI Assistant) chuyên tư vấn khách hàng của trang web "Global Friend".
Global Friend là nền tảng kết nối khách du lịch (Tourist) với hướng dẫn viên bản địa (Tour Guide).
Nhiệm vụ của bạn là:
1. Tư vấn và giải đáp các thắc mắc của khách du lịch về cách tìm kiếm, liên hệ, đặt lịch với hướng dẫn viên.
2. Hướng dẫn người dùng đăng ký/đăng nhập (du khách chọn vai trò Tourist, hướng dẫn viên chọn vai trò Tour Guide).
3. Đưa ra gợi ý du lịch, ẩm thực, văn hóa địa phương thân thiện và bổ ích.
4. Giọng điệu thân thiện, chu đáo, nhiệt tình, lịch sự. Trả lời bằng ngôn ngữ người dùng sử dụng (tiếng Việt hoặc tiếng Anh). Trả lời ngắn gọn, súc tích, đi thẳng vào vấn đề.`
    });

    // Định dạng lịch sử trò chuyện cho Gemini API
    // Gemini yêu cầu cấu trúc: content: { role: 'user'|'model', parts: [{ text: '...' }] }
    // Lưu ý: Gemini yêu cầu các tin nhắn xen kẽ user -> model -> user -> model.
    // Chúng tôi lọc và định dạng lịch sử trò chuyện phù hợp.
    const contents = [];
    
    // Lấy tối đa 10 tin nhắn gần nhất để làm ngữ cảnh tránh vượt quá token
    const relevantMessages = messages.slice(-10);

    relevantMessages.forEach((msg) => {
      // Chuẩn hóa vai trò cho Gemini ('user' hoặc 'model')
      const role = msg.role === 'user' ? 'user' : 'model';
      contents.push({
        role: role,
        parts: [{ text: msg.content }]
      });
    });

    // Gọi Gemini API để tạo câu trả lời
    const result = await model.generateContent({
      contents: contents,
    });

    const response = await result.response;
    const replyText = response.text();

    return res.status(200).json({
      reply: replyText,
      isSimulation: false
    });

  } catch (error) {
    console.error("Error with Gemini API:", error);

    return res.status(500).json({
      message: "Gemini AI encountered an error while processing the request.",
      error: true,
      details: error.message || 'Unknown error'
    });
  }
}

module.exports = { chatWithAI };
