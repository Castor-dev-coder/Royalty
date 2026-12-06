import { ServiceCardSkeleton, ReviewCardSkeleton, Skeleton } from './Skeleton.jsx'

// Page-shaped loading placeholders shown while a lazily loaded route chunk
// arrives. The navigation and footer stay mounted (see AppShell.jsx), so only
// the content area swaps in. Every variant mirrors the current editorial
// page composition on the paper surface (theme-aware, never hard-coded
// black), so the swap-in doesn't shift or flash.

function SkeletonStatus({ label }) {
  return (
    <span aria-busy="true" className="sr-only" role="status">
      {label}
    </span>
  )
}

function ServicesPageSkeleton() {
  return (
    <>
      <SkeletonStatus label="Loading services" />
      <main className="surface-paper services-page" aria-hidden="true">
      <div className="section-shell">
        <Skeleton className="mb-10 h-3 w-40" />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <Skeleton className="h-3 w-52" />
            <Skeleton className="mt-5 h-16 w-3/4 max-w-[560px]" />
            <Skeleton className="mt-6 h-4 w-[min(100%,480px)]" />
            <Skeleton className="mt-2.5 h-4 w-[min(100%,380px)]" />
          </div>
          <div className="hidden lg:block">
            <Skeleton className="h-10 w-16" />
            <Skeleton className="mt-3 h-3 w-24" />
            <Skeleton className="mt-8 h-10 w-16" />
            <Skeleton className="mt-3 h-3 w-32" />
            <Skeleton className="mt-8 h-11 w-full rounded-none" />
          </div>
        </div>
        <Skeleton className="mt-12 h-12 w-full rounded-none" />
        <div className="mt-6 flex gap-6 border-b border-(--line) pb-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
        <div className="editorial-services-grid mt-10">
          {Array.from({ length: 6 }, (_, index) => (
            <ServiceCardSkeleton key={index} />
          ))}
        </div>
      </div>
      </main>
    </>
  )
}

function ReviewsPageSkeleton() {
  return (
    <>
      <SkeletonStatus label="Loading reviews" />
      <main className="surface-paper reviews-page" aria-hidden="true">
      <section className="section-shell reviews-catalogue">
        <Skeleton className="mb-10 h-3 w-36" />
        <div className="reviews-hero">
          <div>
            <Skeleton className="h-3 w-36" />
            <Skeleton className="mt-5 h-16 w-4/5 max-w-[560px]" />
            <Skeleton className="mt-3 h-16 w-2/5 max-w-[300px]" />
          </div>
          <div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="mt-2.5 h-4 w-4/5" />
            <Skeleton className="mt-2.5 h-4 w-3/5" />
          </div>
        </div>
        <div className="reviews-overview">
          <div className="reviews-summary">
            <Skeleton className="h-3 w-32" />
            <div className="mt-6 flex flex-col gap-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
              <Skeleton className="h-4 w-3/6" />
            </div>
          </div>
          <div className="reviews-visit">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="mt-5 h-10 w-4/5" />
            <Skeleton className="mt-5 h-4 w-full" />
            <Skeleton className="mt-2.5 h-4 w-3/4" />
          </div>
        </div>
        <div className="reviews-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <ReviewCardSkeleton key={index} />
          ))}
        </div>
      </section>
      </main>
    </>
  )
}

function ContentPageSkeleton() {
  return (
    <>
      <SkeletonStatus label="Loading page" />
      <main className="surface-paper" aria-hidden="true">
      <div className="section-shell py-16">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-5 h-14 w-[min(100%,520px)]" />
        <Skeleton className="mt-5 h-4 w-[min(100%,420px)]" />
        <Skeleton className="mt-2.5 h-4 w-[min(100%,320px)]" />
        <div className="mt-14 grid gap-10 lg:grid-cols-2">
          <Skeleton className="h-[420px] rounded-none" />
          <div className="flex flex-col gap-4 pt-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-4 h-24 w-full" />
          </div>
        </div>
      </div>
      </main>
    </>
  )
}

export { ServicesPageSkeleton, ReviewsPageSkeleton, ContentPageSkeleton }
export default ContentPageSkeleton
