import { Unsubscribe } from "@/feature/emails/Unsubscribe";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stop emails",
  robots: { index: false },
  // The address holds the token of the link
  referrer: "no-referrer",
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="container-page max-w-xl py-16 lg:py-24 space-y-6 text-center">
      <h1 className="text-4xl sm:text-5xl uppercase">Stop these emails?</h1>
      <Unsubscribe token={typeof token === "string" ? token : ""} />
    </div>
  );
}
