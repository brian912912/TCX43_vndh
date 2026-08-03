export default function SkeletonCard() {
  return (
    <div className="bg-white rounded-3xl overflow-hidden border border-emerald-100/60 shadow-sm flex flex-col justify-between h-full min-h-[480px]">
      <div>
        {/* Image Placeholder with shimmer */}
        <div className="relative h-56 animate-shimmer">
          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm w-16 h-5 rounded-full flex items-center justify-center gap-1 shadow-sm">
            <div className="w-3 h-3 rounded-full bg-amber-200 animate-pulse"></div>
            <div className="w-6 h-2 rounded bg-slate-200 animate-pulse"></div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Name & Location Placeholder */}
          <div className="space-y-2">
            <div className="h-6 bg-slate-200 rounded w-3/4 animate-pulse"></div>
            <div className="h-4 bg-slate-100 rounded w-1/3 animate-pulse flex items-center gap-1.5">
              <div className="w-3 h-3 bg-emerald-200 rounded-full"></div>
              <div className="w-16 h-2.5 bg-slate-200 rounded"></div>
            </div>
          </div>

          {/* Bio Placeholder */}
          <div className="space-y-2">
            <div className="h-3 bg-slate-100 rounded w-full animate-pulse"></div>
            <div className="h-3 bg-slate-100 rounded w-5/6 animate-pulse"></div>
          </div>

          {/* Tags Placeholder */}
          <div className="flex gap-2 pt-1">
            <div className="h-5 bg-emerald-50/60 rounded w-12 animate-pulse"></div>
            <div className="h-5 bg-emerald-50/60 rounded w-16 animate-pulse"></div>
            <div className="h-5 bg-emerald-50/60 rounded w-10 animate-pulse"></div>
          </div>

          {/* Rate/Language Details Placeholder */}
          <div className="border-t border-dashed border-slate-100 pt-3 flex items-center justify-between">
            <div className="space-y-1">
              <div className="h-2 bg-slate-100 rounded w-8 animate-pulse"></div>
              <div className="h-5 bg-emerald-100/50 rounded w-16 animate-pulse"></div>
            </div>
            <div className="space-y-1 flex flex-col items-end">
              <div className="h-2 bg-slate-100 rounded w-14 animate-pulse"></div>
              <div className="h-4 bg-slate-200 rounded w-12 animate-pulse"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Button Placeholder */}
      <div className="px-5 pb-5 pt-1">
        <div className="h-12 bg-slate-100 rounded-2xl w-full animate-pulse"></div>
      </div>
    </div>
  );
}
