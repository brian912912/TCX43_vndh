require('dotenv').config();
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

console.log('Testing SMTP connection...');
console.log('Host:', process.env.SMTP_HOST);
console.log('Port:', process.env.SMTP_PORT);
console.log('User:', process.env.SMTP_USER);
console.log('Pass set:', !!process.env.SMTP_PASS);

transporter.verify((error, success) => {
  if (error) {
    console.error('\n❌ SMTP connection FAILED:');
    console.error('Code:', error.code);
    console.error('Message:', error.message);
    if (error.code === 'EAUTH') {
      console.error('\n👉 Fix: Your Gmail App Password is wrong or 2FA is not enabled.');
      console.error('   Go to: https://myaccount.google.com/apppasswords and create a new one.');
    }
    if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
      console.error('\n👉 Fix: Port 587 may be blocked by your network/firewall.');
    }
  } else {
    console.log('\n✅ SMTP connection SUCCESS! Server is ready to send emails.');
    
    // Now try sending a real test email
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.SMTP_USER,
      subject: 'Global Friend - SMTP Test',
      html: '<h2>✅ Email working!</h2><p>OTP test: <b>123456</b></p>',
    }, (err, info) => {
      if (err) {
        console.error('\n❌ Send email FAILED:', err.message);
      } else {
        console.log('\n✅ Test email sent! Check inbox of:', process.env.SMTP_USER);
        console.log('Message ID:', info.messageId);
      }
    });
  }
});
