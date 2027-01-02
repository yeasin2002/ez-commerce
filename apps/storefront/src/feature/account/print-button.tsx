"use client";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button
      onClick={() => window.print()}
      className="h-10 rounded-full px-5 text-xs font-semibold"
    >
      Print or save as PDF
    </Button>
  );
}
