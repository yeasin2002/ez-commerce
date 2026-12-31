import type { Metadata } from "next";
import { PaymentReturn } from "@/feature/checkout/PaymentReturn";

export const metadata: Metadata = {
  title: "Your Payment",
  description: "The result of your online payment.",
  robots: { index: false },
};

export default async function PaymentReturnPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string; id: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const [{ countryCode, id }, { result }] = await Promise.all([
    params,
    searchParams,
  ]);

  return (
    <PaymentReturn
      paymentId={id}
      wasStopped={result === "stopped"}
      countryCode={countryCode}
    />
  );
}
