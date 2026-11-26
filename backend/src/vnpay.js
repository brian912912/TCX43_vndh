import { createHmac, timingSafeEqual } from 'node:crypto';

const encode = (value) => encodeURIComponent(String(value)).replace(/%20/g, '+');

export function buildVnpaySignatureData(params) {
  return Object.keys(params)
    .filter((key) => key.startsWith('vnp_') && key !== 'vnp_SecureHash' && key !== 'vnp_SecureHashType')
    .sort()
    .map((key) => `${encode(key)}=${encode(params[key])}`)
    .join('&');
}

export function signVnpayParams(params, secret) {
  return createHmac('sha512', secret)
    .update(buildVnpaySignatureData(params), 'utf8')
    .digest('hex');
}

export function verifyVnpayParams(params, secret) {
  const provided = String(params.vnp_SecureHash || '').toLowerCase();
  if (!/^[a-f0-9]{128}$/.test(provided)) return false;
  const expected = signVnpayParams(params, secret);
  return timingSafeEqual(Buffer.from(provided, 'hex'), Buffer.from(expected, 'hex'));
}

export function createVnpayPaymentUrl({
  amountVnd,
  txnRef,
  orderInfo,
  ipAddress,
  env = process.env,
  now = new Date(),
}) {
  const { VNPAY_TMN_CODE, VNPAY_HASH_SECRET, VNPAY_RETURN_URL, VNPAY_URL } = env;
  if (!VNPAY_TMN_CODE || !VNPAY_HASH_SECRET || !VNPAY_RETURN_URL) {
    const error = new Error('VNPAY Sandbox is not configured on the server');
    error.status = 503;
    throw error;
  }
  if (!Number.isSafeInteger(amountVnd) || amountVnd <= 0) {
    const error = new Error('Payment amount must be a positive VND integer');
    error.status = 400;
    throw error;
  }

  const date = (value) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(value);
    const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
    return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
  };
  const params = {
    vnp_Amount: String(amountVnd * 100),
    vnp_BankCode: 'VNPAYQR',
    vnp_Command: 'pay',
    vnp_CreateDate: date(now),
    vnp_CurrCode: 'VND',
    vnp_ExpireDate: date(new Date(now.getTime() + 15 * 60 * 1000)),
    vnp_IpAddr: ipAddress,
    vnp_Locale: 'vn',
    vnp_OrderInfo: orderInfo,
    vnp_OrderType: 'other',
    vnp_ReturnUrl: VNPAY_RETURN_URL,
    vnp_TmnCode: VNPAY_TMN_CODE,
    vnp_TxnRef: txnRef,
    vnp_Version: '2.1.0',
  };
  const signature = signVnpayParams(params, VNPAY_HASH_SECRET);
  const query = Object.keys(params)
    .sort()
    .map((key) => `${encode(key)}=${encode(params[key])}`)
    .join('&');
  const gateway = VNPAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
  return `${gateway}?${query}&vnp_SecureHash=${signature}`;
}
