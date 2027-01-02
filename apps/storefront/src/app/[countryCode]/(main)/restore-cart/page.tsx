import { RestoreCart } from "@/feature/emails/RestoreCart";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Back to your cart",
  robots: { index: false },
  // The address holds the token of the link
  referrer: "no-referrer",
};

export default async function RestoreCartPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const [{ countryCode }, { token }] = await Promise.all([
    params,
    searchParams,
  ]);

  return (
    <div className="container-page max-w-xl py-16 lg:py-24 space-y-6 text-center">
      <h1 className="text-4xl sm:text-5xl uppercase">Back to your cart</h1>
      <RestoreCart
        token={typeof token === "string" ? token : ""}
        countryCode={countryCode}
      />
    </div>
  );
}
