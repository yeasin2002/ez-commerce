"use client";

import { Button } from "@/components/ui/button";
import { useIsNative } from "@/lib/capacitor";
import { startGoogleLogin } from "@/lib/data/customer";
import { IconBrandGoogle } from "@tabler/icons-react";
import { useState } from "react";

const GOOGLE_LOGIN_ENABLED =
  process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED === "true";

interface SocialLoginProps {
  countryCode: string;
  toCheckout?: boolean;
}

export const SocialLogin = ({
  countryCode,
  toCheckout = false,
}: SocialLoginProps) => {
  const isNative = useIsNative();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Google refuses to sign people in inside an app's web view
  if (!GOOGLE_LOGIN_ENABLED || isNative) return null;

  const continueWithGoogle = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await startGoogleLogin(countryCode, toCheckout);
      if ("location" in result) {
        window.location.assign(result.location);
        return;
      }
      setError(result.error);
    } catch {
      setError("We couldn't reach the store. Please try again.");
    }
    setIsLoading(false);
  };

  return (
    <div className="w-full max-w-[320px] mt-6 space-y-6">
      {/* Top Horizontal Bar / Divider */}
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-3 text-muted-foreground font-medium tracking-wider">
            OR
          </span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        disabled={isLoading}
        onClick={continueWithGoogle}
        className="w-full rounded-full border-border hover:bg-muted font-medium flex items-center justify-center gap-2 h-10"
      >
        <IconBrandGoogle className="size-5" />
        <span>{isLoading ? "Opening Google..." : "Continue with Google"}</span>
      </Button>

      {error && (
        <p role="alert" className="text-xs text-center text-red-500">
          {error}
        </p>
      )}
    </div>
  );
};
