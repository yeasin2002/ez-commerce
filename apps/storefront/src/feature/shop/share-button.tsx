"use client";

import { Button } from "@/components/ui/button";
import { Share2 } from "lucide-react";
import { useState } from "react";

export function ShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");

  const handleShare = async () => {
    const url = window.location.href;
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
      setMessage("Couldn't copy the link. Copy it from the address bar.");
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
