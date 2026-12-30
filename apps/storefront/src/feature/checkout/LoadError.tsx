"use client";

import { Button } from "@/components/ui/button";
import { stepButtonClass } from "./StepCard";

// Used as the `error.tsx` boundary of the checkout and confirmation pages.
export default function LoadError() {
  return (
    <div className="container-page py-16 text-center space-y-5">
      <p role="alert" className="text-sm text-ink font-sans">
        Something went wrong while loading this page. Please try again.
      </p>
      <Button
        type="button"
        onClick={() => window.location.reload()}
        className={stepButtonClass}
      >
        Try again
      </Button>
    </div>
  );
}
