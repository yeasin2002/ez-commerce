"use client";

import { Button } from "@/components/ui/button";
import { Share2 } from "lucide-react";
import { useState } from "react";

interface ShareButtonProps {
  title: string;
  /** The address to share. Without it, the current page. */
  url?: string;
}

export function ShareButton({ title, url: otherUrl }: ShareButtonProps) {
  const [message, setMessage] = useState("");

  const handleShare = async () => {
    const url = otherUrl ?? window.location.href;
    setMessage("");

    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // The shopper closed the share sheet
        if ((error as Error).name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied");
    } catch {
      setMessage(
        otherUrl
          ? "Couldn't copy the link. Select the text instead."
          : "Couldn't copy the link. Copy it from the address bar.",
      );
    }
  };

  return (
    <div className="flex items-center gap-3 text-xs text-mute">
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full text-xs"
        onClick={handleShare}
      >
        <Share2 />
        Share
      </Button>
      <span role="status">{message}</span>
    </div>
  );
}
