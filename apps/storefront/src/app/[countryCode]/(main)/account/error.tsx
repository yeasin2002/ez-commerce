"use client";

import { Button } from "@/components/ui/button";
import { IconAlertCircle } from "@tabler/icons-react";

export default function AccountError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="border border-hairline-soft rounded-xl p-10 flex flex-col items-center text-center gap-3"
    >
      <IconAlertCircle size={28} className="text-sale" />
      <h1 className="text-2xl font-display uppercase tracking-wider text-ink">
        We couldn&apos;t load this page
      </h1>
      <p className="text-xs text-mute font-sans">
        Your account information is safe. Please try again in a moment.
      </p>
      <Button
        onClick={() => unstable_retry()}
        className="mt-2 rounded-full bg-ink hover:bg-charcoal text-canvas px-6 text-xs font-semibold uppercase tracking-wider border-none h-11 cursor-pointer font-sans"
      >
        Try again
      </Button>
    </div>
  );
}
