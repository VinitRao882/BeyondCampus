export function SkeletonBlock({ className = '' }) {
  return <div aria-hidden="true" className={`bc-skeleton rounded-md ${className}`} />;
}

export function TaskBriefSkeleton({ label = 'Loading task brief…' }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="space-y-4">
      <span className="sr-only">{label}</span>

      {/* Top back-link + switcher row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SkeletonBlock className="h-8 w-44 rounded-full" />
        <SkeletonBlock className="h-8 w-52 rounded-full" />
      </div>

      {/* Main 2-column layout inspired by structured content + side metadata skeleton */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {/* Primary Task Brief Card */}
          <div className="lg-card rounded-2xl p-6">
            <div className="flex items-start gap-4">
              <SkeletonBlock className="h-12 w-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <SkeletonBlock className="h-6 w-3/4 rounded-lg" />
                <div className="flex flex-wrap gap-2">
                  <SkeletonBlock className="h-5 w-20 rounded-full" />
                  <SkeletonBlock className="h-5 w-28 rounded-full" />
                  <SkeletonBlock className="h-5 w-16 rounded-full" />
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <SkeletonBlock className="h-3.5 w-full" />
              <SkeletonBlock className="h-3.5 w-11/12" />
              <SkeletonBlock className="h-3.5 w-2/3" />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#e0dcd4] pt-5 sm:grid-cols-3 dark:border-[#34312e]">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="space-y-2">
                  <SkeletonBlock className="h-2.5 w-16" />
                  <SkeletonBlock className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          </div>

          {/* Requirements Card */}
          <div className="lg-card rounded-2xl p-6">
            <SkeletonBlock className="h-4 w-36" />
            <div className="mt-4 space-y-3">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <SkeletonBlock className="h-4 w-4 shrink-0 rounded-full" />
                  <SkeletonBlock className={`h-3.5 ${idx % 2 === 0 ? 'w-11/12' : 'w-4/5'}`} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Hidden Tests & Offline Meta */}
        <div className="space-y-4 lg:col-span-4">
          <div className="lg-card rounded-2xl p-5">
            <SkeletonBlock className="h-4 w-32" />
            <div className="mt-4 space-y-2.5">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="lg-well flex items-center gap-3 rounded-xl p-3">
                  <SkeletonBlock className="h-7 w-7 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <SkeletonBlock className="h-3 w-5/6" />
                    <SkeletonBlock className="h-2.5 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg-card rounded-2xl p-5 space-y-3">
            <SkeletonBlock className="h-3.5 w-full" />
            <SkeletonBlock className="h-3.5 w-3/4" />
            <SkeletonBlock className="mt-2 h-10 w-full rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceSkeleton({ label = 'Loading workspace…' }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="space-y-4">
      <span className="sr-only">{label}</span>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <SkeletonBlock className="h-7 w-64 rounded-lg" />
          <SkeletonBlock className="h-3 w-44" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-7 w-28 rounded-full" />
          <SkeletonBlock className="h-7 w-20 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg-card overflow-hidden rounded-2xl lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#e0dcd4] px-4 py-3 dark:border-[#34312e]">
            <SkeletonBlock className="h-4 w-36" />
            <div className="flex gap-2">
              <SkeletonBlock className="h-7 w-20 rounded-full" />
              <SkeletonBlock className="h-7 w-20 rounded-full" />
            </div>
          </div>
          <div className="space-y-3 p-5">
            {[
              'w-2/5',
              'w-1/4',
              'w-3/5',
              'w-1/2',
              'w-3/4',
              'w-2/3',
              'w-1/3',
              'w-4/5',
              'w-3/5',
              'w-1/2',
              'w-2/5',
            ].map((width, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <SkeletonBlock className="h-3 w-5 shrink-0" />
                <SkeletonBlock className={`h-3.5 ${width}`} />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-[#e0dcd4] px-4 py-3 dark:border-[#34312e]">
            <SkeletonBlock className="h-3 w-40" />
            <SkeletonBlock className="h-8 w-36 rounded-full" />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="lg-card rounded-2xl p-5 space-y-3">
            <SkeletonBlock className="h-3.5 w-28" />
            <SkeletonBlock className="h-8 w-16 rounded-lg" />
            <SkeletonBlock className="h-1.5 w-full rounded-full" />
            <SkeletonBlock className="h-3 w-24" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[0, 1].map((idx) => (
              <div key={idx} className="lg-card rounded-2xl p-4 space-y-2.5">
                <SkeletonBlock className="h-3 w-16" />
                <SkeletonBlock className="h-7 w-12 rounded-lg" />
                <SkeletonBlock className="h-1.5 w-full rounded-full" />
              </div>
            ))}
          </div>
          <div className="lg-card rounded-2xl p-5 space-y-3">
            <SkeletonBlock className="h-3.5 w-32" />
            <SkeletonBlock className="h-14 w-full rounded-lg" />
            <SkeletonBlock className="h-3 w-2/3" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton({ label = 'Loading available assessments…' }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            aria-hidden="true"
            className="lg-card flex flex-col justify-between rounded-2xl p-5"
          >
            <div>
              <div className="flex items-start gap-3">
                <SkeletonBlock className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonBlock className="h-4 w-4/5" />
                  <div className="flex gap-1.5">
                    <SkeletonBlock className="h-4 w-16 rounded-full" />
                    <SkeletonBlock className="h-4 w-14 rounded-full" />
                    <SkeletonBlock className="h-4 w-12 rounded-full" />
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <SkeletonBlock className="h-3 w-full" />
                <SkeletonBlock className="h-3 w-11/12" />
                <SkeletonBlock className="h-3 w-2/3" />
              </div>
              <div className="lg-well mt-4 flex items-center gap-3 rounded-xl p-3">
                <SkeletonBlock className="h-8 w-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <SkeletonBlock className="h-3 w-3/5" />
                  <SkeletonBlock className="h-2.5 w-2/5" />
                </div>
              </div>
            </div>
            <SkeletonBlock className="mt-5 h-9 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
