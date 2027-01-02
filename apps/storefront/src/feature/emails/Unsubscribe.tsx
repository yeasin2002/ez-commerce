"use client";

import { Button } from "@/components/ui/button";
import { sdk } from "@lib/config";
import { useState } from "react";

/** Mail scanners open links, so nothing changes until someone presses the button. */
export function Unsubscribe({ token }: { token: string }) {
  const [status, setStatus] = useState<
    "idle" | "saving" | "done" | "invalid" | "error"
  >(token ? "idle" : "invalid");

  const unsubscribe = async () => {
    setStatus("saving");
    try {
      await sdk.client.fetch("/store/unsubscribe", {
        method: "POST",
        body: { token },
      });
      setStatus("done");
    } catch (error) {
      setStatus(
        (error as { status?: number }).status === 400 ? "invalid" : "error",
      );
    }
  };

  if (status === "done") {
    return (
      <p role="status" className="text-sm text-success">
        Done. You won&apos;t get these emails any more.
      </p>
    );
  }
  if (status === "invalid") {
    return (
      <p role="alert" className="text-sm text-sale">
        This link isn&apos;t valid. Please open the link in the email again.
      </p>
    );
  }
  return (
    <>
      <p className="text-sm text-muted-foreground">
        You will still get emails about your orders and your account.
      </p>
      {status === "error" && (
        <p role="alert" className="text-sm text-sale">
          That didn&apos;t work. Please try again.
        </p>
      )}
      <Button
        onClick={unsubscribe}
        disabled={status === "saving"}
        className="h-11 rounded-full px-8 text-xs uppercase tracking-wider"
      >
        {status === "saving" ? "Saving..." : "Stop these emails"}
      </Button>
    </>
  );
}
