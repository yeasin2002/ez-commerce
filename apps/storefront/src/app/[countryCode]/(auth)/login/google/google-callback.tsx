"use client";

import { Button } from "@/components/ui/button";
import { finishGoogleLogin } from "@/lib/data/customer";
import { WISHLIST_QUERY_KEY } from "@/lib/hooks/use-wishlist";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface GoogleCallbackProps {
  countryCode: string;
  code: string;
  state: string;
}

// Runs in the browser, because the login cookies aren't sent with the request
// that comes from Google's site.
export function GoogleCallback({
  countryCode,
  code,
  state,
}: GoogleCallbackProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const hasStarted = useRef(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [nextPage, setNextPage] = useState<string | null>(null);

  useEffect(() => {
    // The code works once, and React runs effects twice in development
    if (hasStarted.current) return;
    hasStarted.current = true;

    finishGoogleLogin(code, state)
      .then((result) => {
        if (result.state === "error") {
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
  }, [code, state, queryClient, router]);

  if (hasFailed) {
    return (
      <div role="alert" className="space-y-5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Google sign-in didn&apos;t work
        </h1>
        <p className="text-sm text-muted-foreground">
          The sign-in was cancelled or took too long. Please try again.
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
