import { useCallback, useEffect, useState } from 'react';
import { CheckCircle, RefreshCw, XCircle } from 'lucide-react';
import { getAdminPendingPayments, reviewAdminPayment } from './services/api';

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(amount || 0)}₫`;

export default function AdminPaymentReview() {
  const [payments, setPayments] = useState([]);
  const [reasons, setReasons] = useState({});
  const [busyId, setBusyId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    try {
      setErrorMessage('');
      setPayments(await getAdminPendingPayments());
    } catch (error) {
      setErrorMessage(error.message || 'Không thể tải các giao dịch cần xác minh.');
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const review = async (payment, action) => {
    const note = reasons[payment.id] || '';
    if (action === 'reject' && note.trim().length < 4) {
      setErrorMessage('Nhập lý do từ chối tối thiểu 4 ký tự.');
      return;
    }
    if (action === 'confirm' &&
        !window.confirm(`Xác nhận đã đối chiếu giao dịch ${payment.reference} với sao kê ngân hàng?`)) {
      return;
    }
    setBusyId(payment.id);
    setErrorMessage('');
    setNotice('');
    try {
      await reviewAdminPayment(payment.id, action, note);
      setNotice(action === 'confirm' ? 'Đã xác nhận giao dịch.' : 'Đã từ chối yêu cầu xác minh.');
      setPayments((current) => current.filter((entry) => entry.id !== payment.id));
    } catch (error) {
      setErrorMessage(error.message || 'Không thể cập nhật giao dịch.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8" aria-label="Xác minh thanh toán">
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-slate-900">Đối chiếu chuyển khoản</h1>
            <p className="mt-1 text-sm text-slate-600">
              Chỉ xác nhận sau khi giao dịch và đúng số tiền đã xuất hiện trong sao kê tài khoản nhận.
            </p>
          </div>
          <button type="button" onClick={refresh} className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700">
            <RefreshCw size={15} /> Làm mới
          </button>
        </div>

        {errorMessage && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{errorMessage}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {payments.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">Không có giao dịch đang chờ xác minh.</p>
        ) : (
          <div className="space-y-4">
            {payments.map((payment) => (
              <article key={payment.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {payment.type === 'deposit' ? 'Tiền cọc 50%' : 'Thanh toán phần còn lại'} · {formatVnd(payment.amountVnd)}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">{payment.travelerName} · {payment.travelerEmail}</p>
                    <p className="mt-1 text-sm">Nội dung chuyển khoản: <strong>{payment.reference}</strong></p>
                    <p className="text-xs text-slate-500">Được báo lúc {new Date(payment.claimedAt).toLocaleString('vi-VN')}</p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">Chờ đối chiếu thủ công</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === payment.id}
                    onClick={() => review(payment, 'confirm')}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    <CheckCircle size={16} /> Xác nhận đã nhận tiền
                  </button>
                  <input
                    value={reasons[payment.id] || ''}
                    onChange={(event) => setReasons((current) => ({ ...current, [payment.id]: event.target.value }))}
                    maxLength={500}
                    placeholder="Lý do từ chối (nếu cần)"
                    className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busyId === payment.id}
                    onClick={() => review(payment, 'reject')}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50"
                  >
                    <XCircle size={16} /> Từ chối
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
