import type { Metadata } from "next";
import { retrieveCustomer } from "@lib/data/customer";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Create an Account",
  description:
    "Create an account to follow your orders and save your addresses.",
};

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
