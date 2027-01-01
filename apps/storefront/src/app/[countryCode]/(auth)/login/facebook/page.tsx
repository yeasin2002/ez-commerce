import type { Metadata } from "next";
import { SocialCallback } from "@/feature/auth/social-callback";

export const metadata: Metadata = {
  title: "Signing In",
};

export default async function FacebookCallbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>;
  searchParams: Promise<{ code?: string | string[]; state?: string | string[] }>;
}) {
  const { countryCode } = await params;
  const { code, state } = await searchParams;

  return (
    <SocialCallback
      provider="facebook"
      countryCode={countryCode}
      code={String(code ?? "")}
      state={String(state ?? "")}
    />
  );
}
