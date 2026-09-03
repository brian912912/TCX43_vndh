import { useEffect, useState } from 'react';
import { Star, Reply } from 'lucide-react';

export default function ReviewList({ guideId }) {
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    if (!guideId) return;
    const fetchReviews = async () => {
      try {
        const res = await fetch(`${process.env.REACT_APP_API_URL || ''}/api/v1/reviews/user/${guideId}`);
        const data = await res.json();
        setReviews(data);
      } catch (err) {
        console.error('Failed to load reviews', err);
      }
    };
    fetchReviews();
  }, [guideId]);

  if (!guideId) return null;

  return (
    <div className="space-y-6">
      {reviews.map((review) => (
        <div key={review._id || review.id} className="border-b border-slate-100 last:border-b-0 pb-6 last:pb-0">
          <div className="flex items-start gap-4">
            <img
              src={review.reviewerId?.avatar || ''}
              alt={review.reviewerId?.fullName || 'Reviewer'}
              className="w-12 h-12 rounded-full object-cover"
            />
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <h4 className="font-bold text-slate-900">
                  {review.reviewerId?.fullName || 'Anonymous'}
                </h4>
                <span className="text-xs text-slate-400">
                  {new Date(review.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-1 mb-2">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <Star
                    key={idx}
                    className={`w-4 h-4 ${idx <= review.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`}
                  />
                ))}
              </div>
              <p className="text-slate-600 text-sm leading-relaxed mb-3">
                {review.comment}
              </p>
              {review.attachmentUrl && (
                <a
                  href={review.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-emerald-600 hover:underline"
                >
                  Xem ảnh đính kèm
                </a>
              )}
              <button className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-emerald-600 transition-colors">
                <Reply className="w-3 h-3" />
                Trả lời
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
