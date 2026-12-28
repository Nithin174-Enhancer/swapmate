import { ItemCardSkeleton } from "@/components/items/item-card";
import { Skeleton } from "@/components/ui/skeleton";

export default function BrowseLoading() {
  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page space-y-6 py-8 sm:py-10">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2 border-b border-line pb-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-8 w-24 shrink-0" />
          ))}
        </div>
        <Skeleton className="h-28 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <ItemCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}
