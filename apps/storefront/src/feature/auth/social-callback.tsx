"use client";

import { Button } from "@/components/ui/button";
import { finishSocialLogin } from "@/lib/data/customer";
import type { SocialProvider } from "@/lib/data/cookies";
import { WISHLIST_QUERY_KEY } from "@/lib/hooks/use-wishlist";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface SocialCallbackProps {
  provider: SocialProvider;
  countryCode: string;
  code: string;
  state: string;
}

// Runs in the browser, because the login cookies aren't sent with the request
// that comes from the site of Google or Facebook.
export function SocialCallback({
  provider,
  countryCode,
  code,
  state,
}: SocialCallbackProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const hasStarted = useRef(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [error, setError] = useState<string>();
  const name = provider === "google" ? "Google" : "Facebook";
  const [nextPage, setNextPage] = useState<string | null>(null);

  useEffect(() => {
    // The code works once, and React runs effects twice in development
    if (hasStarted.current) return;
    hasStarted.current = true;

    finishSocialLogin(provider, code, state)
      .then((result) => {
        if (result.state === "error") {
          setError(result.error);
          setHasFailed(true);
          return;
        }
        queryClient.removeQueries({ queryKey: WISHLIST_QUERY_KEY });
        if (result.passwordRemoved) {
          setNextPage(result.destination);
        } else {
          router.replace(result.destination);
        }
      })
      .catch(() => setHasFailed(true));
  }, [provider, code, state, queryClient, router]);

  if (hasFailed) {
    return (
      <div role="alert" className="space-y-5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {name} sign-in didn&apos;t work
        </h1>
        <p className="text-sm text-muted-foreground">
          {error ??
            "The sign-in was cancelled or took too long. Please try again."}
        </p>
        <Button asChild className="w-full h-10 rounded-full">
          <Link href={`/${countryCode}/login`}>Back to login</Link>
        </Button>
      </div>
    );
  }

  if (nextPage) {
    return (
      <div role="status" className="space-y-5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          You&apos;re signed in
        </h1>
        <p className="text-sm text-muted-foreground">
          We connected Google to your existing account. Nobody had confirmed the
          email address of that account before, so we removed its old password to
          keep it safe. Use Google to sign in, or choose a new password with
          &quot;Forgot Password?&quot;.
        </p>
        <Button asChild className="w-full h-10 rounded-full">
          <Link href={nextPage} replace>
            Continue
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <p role="status" className="text-center text-sm text-muted-foreground">
      Signing you in...
    </p>
  );
}
