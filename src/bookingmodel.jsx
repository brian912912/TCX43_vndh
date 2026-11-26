import { useEffect, useState } from 'react';
import { X, ShieldCheck, MapPin, Phone } from 'lucide-react';
import { getPublicGuideAvailability } from './services/api';

function getDefaultStartDate() {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function formatVnd(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}₫`;
}

export default function BookingModal({
  guide,
  onClose,
  onConfirm,
  bookingSuccess,
  isLoading,
  bookingError,
  t,
}) {
  const [phone, setPhone] = useState('');
  const [startDate, setStartDate] = useState(getDefaultStartDate);
  const [hours, setHours] = useState(4);
  const [availableDates, setAvailableDates] = useState([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [selectedYear, selectedMonth] = startDate.split('T')[0].split('-').map(Number);
  const selectedDay = startDate.slice(0, 10);
  const selectedDateAvailable = availableDates.includes(selectedDay);
  useEffect(() => {
    if (!guide?.id) return undefined;
    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError('');
    getPublicGuideAvailability(guide.id, selectedMonth, selectedYear)
      .then((dates) => {
        if (active) setAvailableDates(dates);
      })
      .catch((error) => {
        if (active) setAvailabilityError(error.message || 'Không thể tải lịch rảnh.');
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });
    return () => { active = false; };
  }, [guide?.id, selectedMonth, selectedYear]);
  if (!guide) return null;

  const total = Number(guide.rate || 0) * Number(hours || 0);
  const deposit = Math.ceil(total / 2);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 h-8 w-8 rounded-full bg-slate-50 flex items-center justify-center transition"
        >
          <X size={16} />
        </button>

        {bookingSuccess ? (
          <div className="p-8 text-center space-y-6">
            <div className="h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mx-auto">
              <ShieldCheck size={36} />
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-xl text-slate-800">{t.bookingSuccessTitle}</h4>
              <p className="text-slate-500 text-sm leading-relaxed">
                Yêu cầu đã được gửi tới <strong>{guide.name}</strong>. Bạn chỉ thanh toán tiền cọc 50% sau khi hướng dẫn viên xác nhận lịch và giá.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-2xl text-sm transition shadow-md"
            >
              {t.bookingComplete}
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) => onConfirm(event, { phone, startDate, hours: Number(hours) })}
            className="p-8 space-y-6"
          >
            <div className="text-center space-y-2">
              <h4 className="font-bold text-xl text-slate-800">{t.bookingTitle}</h4>
              <p className="text-slate-500 text-sm">{t.bookingSubtitle}</p>
            </div>

            <div className="flex items-center gap-4 bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/60">
              <img src={guide.avatar} alt={guide.name} className="w-12 h-12 rounded-xl object-cover" />
              <div>
                <h5 className="font-bold text-slate-800">{guide.name}</h5>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <MapPin size={10} className="text-emerald-500" /> {guide.location}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t.bookingPhone}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Phone size={14} />
                  </span>
                  <input
                    type="tel"
                    name="phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    required
                    minLength={8}
                    maxLength={20}
                    placeholder="09xx xxx xxx"
                    className="pl-10 block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition text-sm font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t.bookingStartDate}
                </label>
                <input
                  type="datetime-local"
                  name="startDate"
                  min={getDefaultStartDate()}
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  required
                  className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition text-sm font-medium text-slate-600"
                />
                <p className="mt-2 text-xs text-slate-500">
                  {availabilityLoading
                    ? 'Đang tải ngày có thể đặt...'
                    : `Ngày hướng dẫn viên đánh dấu rảnh trong tháng: ${availableDates.length ? availableDates.map((day) => new Date(`${day}T00:00:00`).toLocaleDateString('vi-VN')).join(' · ') : 'chưa có'}`}
                </p>
                {availabilityError && <p role="alert" className="mt-1 text-xs text-rose-600">{availabilityError}</p>}
                {!availabilityLoading && !availabilityError && !selectedDateAvailable && (
                  <p className="mt-1 text-xs font-semibold text-amber-700">Ngày đã chọn chưa được hướng dẫn viên đánh dấu rảnh.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t.bookingHours}
                </label>
                <input
                  type="number"
                  name="hours"
                  min="1"
                  max="24"
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                  required
                  className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition text-sm font-medium text-slate-600"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-400">{t.bookingBasePrice}</span>
                <span className="font-extrabold text-emerald-600">{formatVnd(guide.rate)}/giờ</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Tổng tiền ({hours} giờ)</span>
                <strong className="text-slate-800">{formatVnd(total)}</strong>
              </div>
              <div className="flex items-center justify-between text-emerald-700">
                <span className="font-bold">Cọc dự kiến 50% sau khi xác nhận</span>
                <strong>{formatVnd(deposit)}</strong>
              </div>
            </div>

            {bookingError && (
              <p role="alert" className="text-sm text-rose-600">{bookingError}</p>
            )}

            <button
              type="submit"
              disabled={isLoading || availabilityLoading || !selectedDateAvailable}
              className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 text-white font-bold py-3.5 rounded-2xl transition shadow-lg"
            >
              {isLoading ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu đặt lịch'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
