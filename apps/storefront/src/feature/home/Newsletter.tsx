"use client";

import { sdk } from "@lib/config";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const submitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || submitting) return;

    setSubmitting(true);
    setStatus("idle");
    setMessage("");

    try {
      await sdk.client.fetch("/store/newsletter", {
        method: "POST",
        body: { email },
      });
      setStatus("success");
      setMessage("Thank you for subscribing! You are now on the VIP list.");
      setEmail("");
    } catch (err) {
      setStatus("error");
      setMessage(
        err instanceof Error && err.message
          ? err.message
          : "Failed to subscribe. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-ink py-20 text-canvas">
      <div className="container-page grid gap-12 md:grid-cols-2 md:items-end">
        <div>
          <span className="text-xs uppercase tracking-[0.3em] text-stone">
            Join the club
          </span>
          <h2 className="mt-3 font-display text-5xl md:text-6xl uppercase leading-[0.9]">
            First to know.
            <br />
            First to wear.
          </h2>
          <p className="mt-6 max-w-md text-canvas/70">
            Kit drops, restocks, and members-only pricing — dropped in your
            inbox before they hit the site.
          </p>
        </div>

        <form
          method="post"
          className="flex flex-col gap-4"
          onSubmit={submitHandler}
        >
          <label
            htmlFor="newsletter-email"
            className="text-xs uppercase tracking-[0.2em] text-stone"
          >
            Email address
          </label>
          <div className="flex h-14 items-center rounded-pill bg-canvas/10 pl-0 pr-2 ring-1 ring-canvas/20 focus-within:ring-canvas/60">
            <input
              id="newsletter-email"
              type="email"
              required
              placeholder="you@somewhere.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              className="flex-1 bg-transparent text-canvas placeholder:text-stone outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 items-center gap-2 rounded-pill bg-canvas px-6 text-sm font-semibold text-ink transition-transform hover:scale-[1.02] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  Subscribing <Loader2 className="h-4 w-4 animate-spin" />
                </>
              ) : (
                <>
                  Subscribe <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>

          {status === "success" && (
            <p className="flex items-center gap-2 text-sm text-emerald-400 font-medium">
              <CheckCircle2 className="h-4 w-4" />
              {message}
            </p>
          )}

          {status === "error" && (
            <p className="text-sm text-red-400 font-medium">{message}</p>
          )}

          {status === "idle" && (
            <p className="text-xs text-stone">
              By subscribing you agree to our privacy policy. Unsubscribe
              anytime.
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
