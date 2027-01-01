import { TrackOrder } from "@/feature/track-order/TrackOrder";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Track Order",
  description:
    "See the progress of your order with your order number and the email address or phone number you ordered with.",
};

export default async function TrackOrderPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <div className="container-page max-w-3xl py-10 lg:py-16 space-y-8">
      <div className="space-y-3">
        <h1 className="text-4xl sm:text-5xl uppercase">Track Order</h1>
        <p className="text-sm text-muted-foreground">
          Enter your order number and the email address or phone number you
          ordered with. The number is on your order confirmation page. Lost it?{" "}
          <Link
            href={`/${countryCode}/contact`}
            className="underline underline-offset-4"
          >
            Contact us
          </Link>
          .
        </p>
      </div>
      <TrackOrder />
    </div>
  );
}
