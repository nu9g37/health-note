/** Static loading skeleton matching the layout dimensions of `/trends` cards and charts. */
export function TrendsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex h-[106px] flex-col gap-2 rounded-xl border border-border bg-surface p-3.5 shadow-sm"
          >
            <div className="h-3.5 w-20 animate-pulse rounded bg-surface-subtle" />
            <div className="h-6 w-24 animate-pulse rounded bg-surface-subtle" />
            <div className="h-3 w-16 animate-pulse rounded bg-surface-subtle" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-3 h-4 w-32 animate-pulse rounded bg-surface-subtle" />
        <div className="h-3 w-full animate-pulse rounded-full bg-surface-subtle" />
        <div className="mt-3 flex gap-3">
          <div className="h-3 w-20 animate-pulse rounded bg-surface-subtle" />
          <div className="h-3 w-20 animate-pulse rounded bg-surface-subtle" />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-3 h-4 w-28 animate-pulse rounded bg-surface-subtle" />
        <div className="h-[260px] w-full animate-pulse rounded-lg bg-surface-subtle" />
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-3 h-4 w-20 animate-pulse rounded bg-surface-subtle" />
        <div className="h-[200px] w-full animate-pulse rounded-lg bg-surface-subtle" />
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-2.5 h-4 w-36 animate-pulse rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
          <div className="h-[88px] animate-pulse rounded-lg bg-surface-subtle" />
          <div className="h-[88px] animate-pulse rounded-lg bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}
