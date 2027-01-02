"use client";

import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";
import { useState } from "react";

interface CopyButtonProps {
  value: string;
  /** What is copied, for screen readers: "voucher ABC". */
  label: string;
}

export function CopyButton({ value, label }: CopyButtonProps) {
  const [message, setMessage] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied");
    } catch {
      setMessage("Couldn't copy. Select the text instead.");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        aria-label={`Copy ${label}`}
        onClick={copy}
        className="h-10 rounded-full px-4 text-xs"
      >
        <Copy />
        Copy
      </Button>
      <span role="status" className="text-xs text-mute">
        {message}
      </span>
    </div>
  );
}
