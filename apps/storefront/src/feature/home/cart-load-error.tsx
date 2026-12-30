import { Button } from "@/components/ui/button";

/** Shown instead of the empty state when the store can't be reached. */
export function CartLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-12">
      <p className="mb-6 text-center text-sm text-mute">
        Your cart could not be loaded. Your items are still saved.
      </p>
      <Button size="lg" className="rounded-full" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
