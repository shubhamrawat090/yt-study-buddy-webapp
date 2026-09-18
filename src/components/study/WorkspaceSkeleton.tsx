import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder shown while the browser copy of the workspace is being read. */
export function WorkspaceSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="rounded-lg border border-border/80 bg-card/70 p-5 backdrop-blur-md"
    >
      <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
        Loading your workspace…
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Skeleton className="aspect-video w-full rounded-md" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-14 w-24 shrink-0 rounded-md" />
              <div className="flex-1 space-y-2 py-1">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
