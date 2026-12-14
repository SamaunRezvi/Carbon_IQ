import { Skeleton } from "@/components/ui/skeleton";

/** Shown at once while a public page is read; the top bar stays where it is. */
export default function Loading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 py-10"
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-5 w-full max-w-xl" />
      <Skeleton className="h-64 w-full" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
