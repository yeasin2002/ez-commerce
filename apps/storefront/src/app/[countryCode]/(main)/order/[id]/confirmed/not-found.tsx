"use client";

import { CheckoutMessage } from "@/feature/checkout/CheckoutMessage";
import { useParams } from "next/navigation";

export default function OrderNotFound() {
  const { countryCode } = useParams<{ countryCode: string }>();

  return (
    <CheckoutMessage
      title="Order not found"
      text="We couldn't find this order. If you placed it with an account, sign in to see it."
      countryCode={countryCode}
    />
  );
}
