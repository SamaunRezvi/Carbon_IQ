import { Skeleton } from "@/components/ui/skeleton";

/** Shown at once while a workspace page is read, so a click always answers. */
export default function Loading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
