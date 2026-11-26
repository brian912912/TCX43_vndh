import { useEffect, useState } from 'react';
import { Camera, Loader2, Save } from 'lucide-react';
import { getGuideProfile, updateGuideProfile, uploadGuideAvatar } from './services/api';

const joinValues = (values) => (Array.isArray(values) ? values.join(', ') : '');

export default function GuideProfileEditor({ currentUser, onUserUpdate }) {
  const [form, setForm] = useState({
    name: '',
    location: '',
    bio: '',
    tags: '',
    languages: '',
    hourlyRate: '',
    avatar: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    getGuideProfile()
      .then(({ profile }) => {
        if (!active) return;
        setForm({
          name: profile.name || '',
          location: profile.location || '',
          bio: profile.bio || '',
          tags: joinValues(profile.tags),
          languages: joinValues(profile.languages),
          hourlyRate: profile.hourlyRate ? String(profile.hourlyRate) : '',
          avatar: profile.avatar || '',
        });
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message || 'Không thể tải hồ sơ hướng dẫn viên.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const setField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrorMessage('');
    setNotice('');
    try {
      await updateGuideProfile({
        name: form.name,
        location: form.location,
        bio: form.bio,
        tags: form.tags.split(',').map((value) => value.trim()).filter(Boolean),
        languages: form.languages.split(',').map((value) => value.trim()).filter(Boolean),
        hourlyRate: Number(form.hourlyRate),
      });
      const updatedUser = { ...currentUser, name: form.name.trim(), profileCompleted: true };
      onUserUpdate?.(updatedUser);
      setNotice('Hồ sơ đã được lưu và cập nhật trong danh sách tìm kiếm.');
    } catch (error) {
      setErrorMessage(error.message || 'Không thể lưu hồ sơ.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const image = event.target.files?.[0];
    event.target.value = '';
    if (!image) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) || image.size > 3 * 1024 * 1024) {
      setErrorMessage('Chọn ảnh JPEG, PNG hoặc WebP có dung lượng tối đa 3 MB.');
      return;
    }
    setUploading(true);
    setErrorMessage('');
    try {
      const result = await uploadGuideAvatar(image);
      setForm((current) => ({ ...current, avatar: result.avatar }));
      onUserUpdate?.({ ...currentUser, avatar: result.avatar });
      setNotice('Ảnh đại diện đã được tải lên bộ lưu trữ riêng của máy chủ.');
    } catch (error) {
      setErrorMessage(error.message || 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500">
        <Loader2 className="mr-2 animate-spin" size={20} /> Đang tải hồ sơ...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-5 pb-6">
      <div className="rounded-2xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
        Hoàn thiện thông tin để khách tìm thấy bạn. Chỉ hồ sơ có địa phương, chuyên môn, ngôn ngữ,
        mức giá và phần giới thiệu hợp lệ mới xuất hiện công khai.
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 p-4">
        {form.avatar ? (
          <img src={form.avatar} alt="Ảnh đại diện" className="h-20 w-20 rounded-2xl object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Camera size={24} />
          </div>
        )}
        <div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            {uploading ? <Loader2 className="animate-spin" size={16} /> : <Camera size={16} />}
            {uploading ? 'Đang tải ảnh...' : 'Tải ảnh đại diện'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              disabled={uploading}
              className="sr-only"
            />
          </label>
          <p className="mt-1 text-xs text-slate-500">JPEG, PNG hoặc WebP · tối đa 3 MB</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Họ và tên
          <input required minLength={2} maxLength={100} value={form.name} onChange={setField('name')} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Địa phương hoạt động
          <input required minLength={2} maxLength={120} value={form.location} onChange={setField('location')} placeholder="Ví dụ: Huế" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700 sm:col-span-2">
          Giới thiệu kinh nghiệm
          <textarea required minLength={20} maxLength={1500} rows={4} value={form.bio} onChange={setField('bio')} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Chuyên môn
          <input required value={form.tags} onChange={setField('tags')} placeholder="Ẩm thực, lịch sử, thiên nhiên" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
          <span className="block text-xs font-normal text-slate-500">Phân tách bằng dấu phẩy, tối đa 10 mục.</span>
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Ngôn ngữ
          <input required value={form.languages} onChange={setField('languages')} placeholder="Tiếng Việt, English" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
          <span className="block text-xs font-normal text-slate-500">Phân tách bằng dấu phẩy, tối đa 8 mục.</span>
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Mức giá mong muốn (VND/giờ)
          <input required type="number" min="50000" max="10000000" step="10000" value={form.hourlyRate} onChange={setField('hourlyRate')} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
        </label>
      </div>

      {errorMessage && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{errorMessage}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <button type="submit" disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
        {saving ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
        {saving ? 'Đang lưu...' : 'Lưu hồ sơ'}
      </button>
    </form>
  );
}
