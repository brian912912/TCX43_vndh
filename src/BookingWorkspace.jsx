import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, RefreshCw, Star, Wallet } from 'lucide-react';
import {
  confirmBookingCompletion,
  claimManualPayment,
  createBalancePayment,
  createDepositPayment,
  getChatThreads,
  getGuideWalletSummary,
  getMyBookings,
  submitBookingReview,
} from './services/api';

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(amount || 0)}₫`;

const statusLabels = {
  awaiting_deposit: 'Chờ thanh toán cọc',
  pending: 'Chờ hướng dẫn viên xác nhận',
  upcoming: 'Đã xác nhận',
  in_progress: 'Đang thực hiện',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

export default function BookingWorkspace({ currentUser, onOpenChat, refreshKey }) {
  const [bookings, setBookings] = useState([]);
  const [threads, setThreads] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [busyBookingId, setBusyBookingId] = useState('');
  const [activePayment, setActivePayment] = useState(null);
  const isGuide = ['guide', 'tour guide', 'tourguide'].includes(currentUser.role?.toLowerCase());

  const refresh = useCallback(async () => {
    try {
      const [nextBookings, nextThreads, nextWallet] = await Promise.all([
        getMyBookings(),
        isGuide ? getChatThreads() : Promise.resolve([]),
        isGuide ? getGuideWalletSummary() : Promise.resolve(null),
      ]);
      setBookings(nextBookings);
      setThreads(nextThreads);
      setWallet(nextWallet);
      setErrorMessage('');
    } catch (error) {
      setErrorMessage(error.message || 'Không thể tải dữ liệu hoạt động.');
    }
  }, [isGuide]);

  useEffect(() => {
    refresh();
  }, [refresh, currentUser.id, refreshKey]);

  const handleComplete = async (bookingId) => {
    setBusyBookingId(bookingId);
    try {
      await confirmBookingCompletion(bookingId);
      await refresh();
    } catch (error) {
      setErrorMessage(error.message || 'Không thể xác nhận hoàn thành.');
    } finally {
      setBusyBookingId('');
    }
  };

  const handlePayDeposit = async (bookingId) => {
    setBusyBookingId(bookingId);
    setErrorMessage('');
    try {
      const payment = await createDepositPayment(bookingId);
      setActivePayment({ ...payment, bookingId, type: 'deposit', status: 'awaiting_transfer' });
    } catch (error) {
      setErrorMessage(error.message || 'Không thể tạo mã QR chuyển khoản.');
    } finally {
      setBusyBookingId('');
    }
  };

  const handlePayBalance = async (bookingId) => {
    setBusyBookingId(bookingId);
    setErrorMessage('');
    try {
      const payment = await createBalancePayment(bookingId);
      setActivePayment({ ...payment, bookingId, type: 'balance', status: 'awaiting_transfer' });
    } catch (error) {
      setErrorMessage(error.message || 'Không thể tạo mã QR thanh toán phần còn lại.');
    } finally {
      setBusyBookingId('');
    }
  };

  const handleClaimPayment = async () => {
    if (!activePayment) return;
    setBusyBookingId(activePayment.bookingId);
    setErrorMessage('');
    try {
      await claimManualPayment(activePayment.paymentId);
      setActivePayment((payment) => ({ ...payment, status: 'pending_review' }));
      await refresh();
    } catch (error) {
      setErrorMessage(error.message || 'Không thể gửi yêu cầu xác minh chuyển khoản.');
    } finally {
      setBusyBookingId('');
    }
  };

  const handleReview = async (event, bookingId) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusyBookingId(bookingId);
    try {
      await submitBookingReview(bookingId, {
        rating: Number(formData.get('rating')),
        comment: String(formData.get('comment') || ''),
      });
      await refresh();
    } catch (error) {
      setErrorMessage(error.message || 'Không thể gửi đánh giá.');
    } finally {
      setBusyBookingId('');
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" aria-label="Đặt lịch và hoạt động">
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              {isGuide ? 'Lịch hẹn, hội thoại & thu nhập' : 'Lịch hẹn của tôi'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Hoàn tất chuyến đi ở cả hai phía để mở đánh giá hai chiều.
            </p>
          </div>
          <button type="button" onClick={refresh} className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700">
            <RefreshCw size={15} /> Làm mới
          </button>
        </div>

        {errorMessage && (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {errorMessage}
          </p>
        )}

        {isGuide && wallet && (
          <div className="mb-6 rounded-2xl bg-emerald-50 p-4">
            <div className="mb-3 flex items-center gap-2 font-semibold text-emerald-900">
              <Wallet size={18} /> Sổ thu nhập từ các khoản thanh toán đã xác nhận
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <p>Tiền cọc gộp: <strong>{formatVnd(wallet.gross)}</strong></p>
              <p>Phí nền tảng: <strong>{formatVnd(wallet.fees)}</strong></p>
              <p>Thu nhập ròng guide: <strong>{formatVnd(wallet.net)}</strong></p>
            </div>
            <p className="mt-2 text-xs text-emerald-800">
              Khoản tiền chỉ được ghi nhận sau khi quản trị viên đối chiếu giao dịch ngân hàng.
            </p>
          </div>
        )}

        {isGuide && threads.length > 0 && (
          <div className="mb-6">
            <h3 className="mb-3 font-semibold text-slate-800">Tin nhắn mới nhất</h3>
            <div className="flex flex-wrap gap-2">
              {threads.map((thread) => (
                <button
                  type="button"
                  key={thread.travelerId}
                  onClick={() => onOpenChat({
                    id: currentUser.guideId || currentUser.id,
                    name: thread.travelerName,
                    avatar: '',
                  }, thread.travelerId)}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-3 py-2 text-sm text-emerald-800"
                >
                  <MessageCircle size={15} />
                  {thread.travelerName}
                </button>
              ))}
            </div>
          </div>
        )}

        {bookings.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
            Chưa có lịch hẹn. Hãy chọn một guide để bắt đầu.
          </p>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const reviewed = booking.reviews.some((review) => review.reviewerId === currentUser.id);
              const ownCompletion = isGuide ? booking.guideCompleted : booking.travelerCompleted;
              const tripEnded = new Date(booking.endDate).getTime() <= Date.now();
              const canConfirmCompletion = ['upcoming', 'in_progress'].includes(booking.status) &&
                booking.depositStatus === 'paid' && tripEnded && !ownCompletion;
              const otherName = isGuide ? booking.traveler.name : booking.guide.name;
              return (
                <article key={booking.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-800">
                        {isGuide ? `Khách: ${otherName}` : `Guide: ${otherName}`}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {new Date(booking.startDate).toLocaleString()} · {booking.hours} giờ
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                      {statusLabels[booking.status] || booking.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
                    <span>Tổng: <strong>{formatVnd(booking.totalAmount)}</strong></span>
                    <span>Cọc 50%: <strong>{formatVnd(booking.depositAmount)}</strong></span>
                    <span>Thanh toán cọc: <strong>
                      {booking.depositStatus === 'paid'
                        ? 'Đã xác nhận'
                        : booking.depositTransferStatus === 'pending_review' ? 'Chờ admin đối chiếu' : 'Chưa thanh toán'}
                    </strong></span>
                    <span>Thanh toán còn lại: <strong>
                      {booking.balanceStatus === 'paid'
                        ? 'Đã xác nhận'
                        : booking.balanceTransferStatus === 'pending_review' ? 'Chờ admin đối chiếu' : 'Chưa thanh toán'}
                    </strong></span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {canConfirmCompletion && (
                      <button
                        type="button"
                        disabled={busyBookingId === booking.id}
                        onClick={() => handleComplete(booking.id)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {busyBookingId === booking.id ? 'Đang lưu...' : 'Xác nhận đã hoàn thành'}
                      </button>
                    )}
                    {!isGuide && booking.status === 'awaiting_deposit' && booking.depositStatus !== 'paid' && booking.depositTransferStatus !== 'pending_review' && (
                      <button
                        type="button"
                        disabled={busyBookingId === booking.id}
                        onClick={() => handlePayDeposit(booking.id)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {busyBookingId === booking.id ? 'Đang tạo QR...' : 'Tạo QR đặt cọc 50%'}
                      </button>
                    )}
                    {!isGuide && booking.status === 'completed' && booking.depositStatus === 'paid' && booking.balanceStatus !== 'paid' && booking.balanceTransferStatus !== 'pending_review' && (
                      <button
                        type="button"
                        disabled={busyBookingId === booking.id}
                        onClick={() => handlePayBalance(booking.id)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {busyBookingId === booking.id ? 'Đang tạo QR...' : 'Thanh toán 50% còn lại'}
                      </button>
                    )}
                    {ownCompletion && booking.status !== 'completed' && (
                      <span className="text-sm text-amber-700">Đã xác nhận; đang chờ phía còn lại.</span>
                    )}
                    {!isGuide && booking.status === 'upcoming' && booking.depositStatus === 'paid' && !tripEnded && (
                      <span className="text-sm text-slate-500">Chỉ xác nhận hoàn thành sau khi chuyến đi kết thúc.</span>
                    )}
                    {booking.status === 'completed' && !reviewed && (
                      <form onSubmit={(event) => handleReview(event, booking.id)} className="flex w-full flex-wrap items-center gap-2">
                        <label className="sr-only" htmlFor={`rating-${booking.id}`}>Số sao</label>
                        <select
                          id={`rating-${booking.id}`}
                          name="rating"
                          defaultValue="5"
                          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        >
                          {[5, 4, 3, 2, 1].map((rating) => (
                            <option key={rating} value={rating}>{rating} sao</option>
                          ))}
                        </select>
                        <label className="sr-only" htmlFor={`comment-${booking.id}`}>Nhận xét</label>
                        <input
                          id={`comment-${booking.id}`}
                          name="comment"
                          required
                          maxLength={2000}
                          placeholder={`Đánh giá ${otherName}...`}
                          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={busyBookingId === booking.id}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-900 disabled:opacity-50"
                        >
                          <Star size={14} /> Gửi đánh giá
                        </button>
                      </form>
                    )}
                    {reviewed && <span className="text-sm text-emerald-700">Bạn đã gửi đánh giá.</span>}
                  </div>

                  {activePayment?.bookingId === booking.id && (
                    <div className="mt-4 grid gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:grid-cols-[180px_1fr]">
                      <img src={activePayment.qrDataUrl} alt="QR chuyển khoản VietQR" className="mx-auto w-44 rounded-xl bg-white p-2" />
                      <div className="space-y-2 text-sm text-slate-700">
                        <p className="font-bold text-slate-900">
                          {activePayment.type === 'deposit' ? 'Tiền cọc 50%' : 'Phần thanh toán còn lại'}: {formatVnd(activePayment.amountVnd)}
                        </p>
                        <p>Ngân hàng: <strong>{activePayment.recipient.bankName}</strong> <span className="text-xs text-slate-500">(BIN {activePayment.recipient.bankBin})</span></p>
                        <p>Số tài khoản: <strong>{activePayment.recipient.accountNumber}</strong></p>
                        <p>Chủ tài khoản: <strong>{activePayment.recipient.accountName}</strong></p>
                        <p>Nội dung chuyển khoản: <strong>{activePayment.reference}</strong></p>
                        {activePayment.status === 'pending_review' ? (
                          <p role="status" className="font-semibold text-amber-800">
                            Đã gửi yêu cầu. Quản trị viên sẽ đối chiếu giao dịch trước khi cập nhật đã thanh toán.
                          </p>
                        ) : (
                          <>
                            <p className="text-xs text-slate-600">
                              Chuyển đúng số tiền và nội dung. Việc gửi yêu cầu xác minh không đồng nghĩa giao dịch đã được xác nhận.
                            </p>
                            <button
                              type="button"
                              disabled={busyBookingId === booking.id}
                              onClick={handleClaimPayment}
                              className="rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                            >
                              Tôi đã chuyển khoản — gửi xác minh
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {booking.reviews.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm text-slate-600">
                      {booking.reviews.map((review) => (
                        <li key={review.id}>
                          <strong>{review.reviewerName}</strong> · {review.rating}/5 — {review.comment}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
