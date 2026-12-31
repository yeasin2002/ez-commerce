import type { Metadata } from "next";
import { GoogleCallback } from "./google-callback";

export const metadata: Metadata = {
  title: "Signing In",
};

export default async function GoogleCallbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>;
  searchParams: Promise<{ code?: string | string[]; state?: string | string[] }>;
}) {
  const { countryCode } = await params;
  const { code, state } = await searchParams;

  return (
    <GoogleCallback
      countryCode={countryCode}
      code={String(code ?? "")}
      state={String(state ?? "")}
    />
  );
}
