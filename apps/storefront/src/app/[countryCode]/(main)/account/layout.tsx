import type { Metadata } from "next";
import React from "react";
import LoadError from "@/feature/checkout/LoadError";
import { Sidebar } from "@/feature/account/sidebar";
import { retrieveCustomer } from "@/lib/data/customer";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  description: "Your orders, addresses and account details.",
  robots: { index: false },
};

interface AccountLayoutProps {
  children: React.ReactNode;
  params: Promise<{
    countryCode: string;
  }>;
}

export default async function AccountLayout({
  children,
  params,
}: AccountLayoutProps) {
  const { countryCode } = await params;

  let customer;
  try {
    customer = await retrieveCustomer();
  } catch {
    // The backend is unreachable. That doesn't mean the customer is signed out.
    return <LoadError />;
  }

  if (!customer) {
    redirect(`/${countryCode}/login`);
  }

  return (
    <div className="container-page animate-in fade-in py-6 duration-300 lg:py-12">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-3">
          <Sidebar countryCode={countryCode} />
        </div>
        <div className="lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}
