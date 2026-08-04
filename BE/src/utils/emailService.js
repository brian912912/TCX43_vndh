const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendOtpEmail = async ({ email, otp }) => {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: 'Global Friend - Mã OTP xác thực tài khoản',
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;">
        <h2>Xin chào!</h2>
        <p>Mã OTP của bạn là:</p>
        <h1 style="font-size:32px;letter-spacing:4px;color:#059669">${otp}</h1>
        <p>Mã này có hiệu lực trong 10 phút.</p>
        <p>Xin vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = { sendOtpEmail };
