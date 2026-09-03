import { useState } from 'react';
import { Star } from 'lucide-react';

export default function ReviewForm({ guideId, onClose }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await fetch(`${process.env.REACT_APP_API_URL || ''}/api/v1/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerId: 'CURRENT_USER_ID', // Replace with real auth id
          revieweeId: guideId,
          type: 'customer',
          rating,
          comment,
          attachmentUrl,
        }),
      });
      // Optionally refresh reviews after submit
      onClose();
    } catch (err) {
      console.error('Failed to submit review', err);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl p-6 w-full max-w-md shadow-lg"
      >
        <h2 className="text-xl font-bold mb-4">Đánh giá hướng dẫn viên</h2>
        <div className="flex items-center mb-4">
          {[1, 2, 3, 4, 5].map((idx) => (
            <Star
              key={idx}
              className={`w-6 h-6 cursor-pointer ${idx <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`}
              onClick={() => setRating(idx)}
            />
          ))}
        </div>
        <textarea
          placeholder="Nhập bình luận..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="w-full border rounded p-2 mb-4"
          rows={3}
          required
        />
        <input
          type="url"
          placeholder="URL ảnh (tùy chọn)"
          value={attachmentUrl}
          onChange={(e) => setAttachmentUrl(e.target.value)}
          className="w-full border rounded p-2 mb-4"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-200 hover:bg-slate-300"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Gửi
          </button>
        </div>
      </form>
    </div>
  );
}
