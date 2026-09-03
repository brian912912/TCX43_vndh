import { useState } from 'react';
import {
  Star,
  MapPin,
  CheckCircle2,
  Languages,
  Calendar,
  Image as ImageIcon,
  Clock,
  DollarSign,
  MessageCircle,
  Reply,
} from 'lucide-react';
import { Calendar as AntCalendar } from 'antd';
import ReviewForm from './ReviewForm';
import ReviewList from './ReviewList';

export default function TourGuideProfile({ guideData }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [showReviewForm, setShowReviewForm] = useState(false);

  // Mock data structure (replace with actual props)
  const guide = guideData || {
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop',
    fullName: 'Nguyễn Thị Mai',
    nickname: 'Mai Hanoi',
    rating: 4.9,
    totalReviews: 127,
    city: 'Hà Nội',
    languages: [
      { name: 'Tiếng Việt', level: 'Native' },
      { name: 'English', level: 'Fluent' },
      { name: 'Korean', level: 'Basic' },
    ],
    tags: ['Foodie', 'Photography', 'History', 'LocalCulture', 'HiddenGems'],
    bioQuote: 'Hà Nội không chỉ là phố cổ, mà là câu chuyện của những con người và những góc khuất chưa ai khám phá.',
    aboutMe: 'Tôi là Mai, một người con của Hà Nội với niềm đam mê chia sẻ văn hóa bản địa. Với 5 năm kinh nghiệm dẫn tour, tôi chuyên tổ chức các tour đi ăn ẩm thực đường phố, chụp ảnh tại các góc phố cổ, và khám phá những làng nghề truyền thống. Tôi tin rằng mỗi chuyến đi nên là một trải nghiệm chân thực, không phải chỉ là điểm đến.',
    photos: [
      'https://images.unsplash.com/photo-1527631746610-bca00a040d60?w=400&h=300&fit=crop',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop',
      'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=400&h=300&fit=crop',
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=300&fit=crop',
      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=400&h=300&fit=crop',
      'https://images.unsplash.com/photo-1548013146-72479768bada?w=400&h=300&fit=crop',
    ],
    tourPackages: [
      {
        id: 1,
        title: 'Street Food Adventure',
        thumbnail: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&h=250&fit=crop',
        duration: '4 hours',
        price: 25,
        priceUnit: 'hour',
      },
      {
        id: 2,
        title: 'Old Quarter Photo Walk',
        thumbnail: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=250&fit=crop',
        duration: 'Full day',
        price: 100,
        priceUnit: 'day',
      },
      {
        id: 3,
        title: 'Hidden Temples Tour',
        thumbnail: 'https://images.unsplash.com/photo-1548013146-72479768bada?w=400&h=250&fit=crop',
        duration: '3 hours',
        price: 20,
        priceUnit: 'hour',
      },
    ],
    certificates: [
      { url: 'https://example.com/cert1.pdf', title: 'Tour Guide License' },
      { url: 'https://example.com/cert2.pdf', title: 'First Aid Certification' },
    ],
    reviews: [], // server‑side reviews will be fetched via ReviewList component
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 py-8 lg:py-12">
        {/* Responsive 2‑Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* LEFT COLUMN - Sticky Sidebar */}
          <div className="lg:col-span-4 lg:sticky lg:top-8 lg:self-start">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
              {/* Avatar & Identity Section */}
              <div className="p-6 pb-4">
                <div className="relative inline-block mb-4">
                  <img
                    src={guide.avatar}
                    alt={guide.fullName}
                    className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
                  />
                  <div className="absolute bottom-1 right-1 bg-emerald-500 rounded-full p-1.5 border-2 border-white">
                    <CheckCircle2 className="w-4 h-4 text-white" fill="white" />
                  </div>
                </div>
                <h1 className="text-2xl font-black text-slate-900 mb-1">{guide.fullName}</h1>
                <p className="text-lg font-semibold text-slate-600 mb-3">@{guide.nickname}</p>
                {/* Rating & Reviews */}
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex items-center gap-1">
                    <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                    <span className="text-xl font-bold text-slate-900">{guide.rating}</span>
                    <span className="text-slate-400">/5</span>
                  </div>
                  <span className="text-slate-400">•</span>
                  <span className="text-sm font-medium text-slate-600">{guide.totalReviews} reviews</span>
                </div>
                {/* Location */}
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin className="w-4 h-4 text-emerald-500" />
                  <span className="font-medium">{guide.city}</span>
                </div>
                {/* Primary CTA Button */}
                <div className="px-6 pb-4">
                  <button className="w-full py-4 rounded-2xl font-bold text-lg shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]">
                    Request Booking
                  </button>
                </div>
                {/* Languages Section */}
                <div className="px-6 py-4 border-t border-slate-100">
                  <div className="flex items-center gap-2 mb-3">
                    <Languages className="w-4 h-4 text-slate-500" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">Languages</h3>
                  </div>
                  <div className="space-y-2">
                    {guide.languages.map((lang, idx) => (
                      <div key={idx} className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-700">{lang.name}</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {lang.level}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Certificates Section */}
                {guide.certificates && guide.certificates.length > 0 && (
                  <div className="px-6 py-4 border-t border-slate-100">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">Certificates</h3>
                    <div className="flex flex-wrap gap-2">
                      {guide.certificates.map((c, i) => (
                        <a
                          key={i}
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs"
                        >
                          {c.title || 'Certificate'}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                {/* Style Tags Section */}
                <div className="px-6 py-4 border-t border-slate-100">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">Specialties</h3>
                  <div className="flex flex-wrap gap-2">
                    {guide.tags.map((tag, idx) => (
                      <span key={idx} className="text-xs font-bold px-3 py-1.5 rounded-full border border-slate-200 text-slate-700">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN - Main Scrollable Content */}
          <div className="lg:col-span-8 space-y-8">
            {/* Introduction Block */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 lg:p-8">
              <div className="relative pl-6 border-l-4 border-emerald-500 mb-6">
                <blockquote className="text-xl lg:text-2xl font-semibold text-slate-800 italic leading-relaxed">
                  "{guide.bioQuote}"
                </blockquote>
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 mb-4">About Me</h2>
                <p className="text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {guide.aboutMe}
                </p>
              </div>
            </div>

            {/* Availability Calendar */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 lg:p-8">
              <div className="flex items-center gap-2 mb-6">
                <Calendar className="w-5 h-5 text-slate-500" />
                <h2 className="text-xl font-bold text-slate-900">Availability</h2>
              </div>
              <div className="tourguide-calendar">
                <AntCalendar
                  fullscreen={false}
                  className="w-full"
                  onSelect={setSelectedDate}
                />
              </div>
            </div>

            {/* Photo & Video Gallery */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 lg:p-8">
              <div className="flex items-center gap-2 mb-6">
                <ImageIcon className="w-5 h-5 text-slate-500" />
                <h2 className="text-xl font-bold text-slate-900">Tour Gallery</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {guide.photos.map((photo, idx) => (
                  <div key={idx} className="aspect-[4/3] rounded-2xl overflow-hidden">
                    <img
                      src={photo}
                      alt={`Tour photo ${idx + 1}`}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Tour Packages */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 lg:p-8">
              <div className="flex items-center gap-2 mb-6">
                <Clock className="w-5 h-5 text-slate-500" />
                <h2 className="text-xl font-bold text-slate-900">Tour Packages</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {guide.tourPackages.map((pkg) => (
                  <div key={pkg.id} className="rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow duration-200">
                    <div className="aspect-video">
                      <img
                        src={pkg.thumbnail}
                        alt={pkg.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-slate-900 mb-2">{pkg.title}</h3>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-slate-600 text-sm">
                          <Clock className="w-4 h-4" />
                          <span>{pkg.duration}</span>
                        </div>
                        <div className="flex items-center gap-1 font-bold text-emerald-600">
                          <DollarSign className="w-4 h-4" />
                          <span>${pkg.price}/{pkg.priceUnit}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Social Proof & Reviews */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 lg:p-8">
              <div className="flex items-center gap-2 mb-6">
                <MessageCircle className="w-5 h-5 text-slate-500" />
                <h2 className="text-xl font-bold text-slate-900">Reviews</h2>
                <button
                  onClick={() => setShowReviewForm(true)}
                  className="ml-auto px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Thêm đánh giá
                </button>
              </div>
              <ReviewList guideId={guide._id} />
            </div>
          </div>
        </div>
      </div>
      {showReviewForm && (
        <ReviewForm guideId={guide._id} onClose={() => setShowReviewForm(false)} />
      )}
    </div>
  );
}
