import { retrieveCustomer } from "@lib/data/customer";
import { redirect } from "next/navigation";
import React from "react";

export default async function RegisterLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  const customer = await retrieveCustomer().catch(() => null);
  if (customer) {
    redirect(`/${countryCode}/account`);
  }

  return children;
}
