"use client";

import { Button } from "@/components/ui/button";
import { useIsNative } from "@/lib/capacitor";
import type { SocialProvider } from "@/lib/data/cookies";
import { startSocialLogin } from "@/lib/data/customer";
import { IconBrandFacebook, IconBrandGoogle } from "@tabler/icons-react";
import { useState } from "react";

// Without keys in the backend the buttons only show a message, so a real store
// hides them until they are switched on
const isDevelopment = process.env.NODE_ENV === "development";

const PROVIDERS = [
  {
    id: "google" as const,
    name: "Google",
    Icon: IconBrandGoogle,
    isEnabled:
      isDevelopment || process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED === "true",
  },
  {
    id: "facebook" as const,
    name: "Facebook",
    Icon: IconBrandFacebook,
    isEnabled:
      isDevelopment ||
      process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED === "true",
  },
].filter(({ isEnabled }) => isEnabled);

interface SocialLoginProps {
  countryCode: string;
  toCheckout?: boolean;
}

export const SocialLogin = ({
  countryCode,
  toCheckout = false,
}: SocialLoginProps) => {
  const isNative = useIsNative();
  const [opening, setOpening] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Google and Facebook refuse to sign people in inside an app's web view
  if (!PROVIDERS.length || isNative) return null;

  const continueWith = async (provider: SocialProvider) => {
    setOpening(provider);
    setError(null);
    try {
      const result = await startSocialLogin(provider, countryCode, toCheckout);
      if ("location" in result) {
        window.location.assign(result.location);
        return;
      }
      setError(result.error);
    } catch {
      setError("We couldn't reach the store. Please try again.");
    }
    setOpening(null);
  };

  return (
    <div className="w-full max-w-[320px] mt-6 space-y-4">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <span className="relative bg-background px-3 text-xs text-muted-foreground font-medium">
          Or continue with
        </span>
      </div>

      <div className="flex gap-3">
        {PROVIDERS.map(({ id, name, Icon }) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            disabled={opening !== null}
            onClick={() => continueWith(id)}
            className="flex-1 h-10 rounded-full gap-2 text-xs cursor-pointer"
          >
            <Icon className="size-4" />
            {opening === id ? "Opening..." : name}
          </Button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-xs text-center text-red-500">
          {error}
        </p>
      )}
    </div>
  );
};
