import type { Metadata } from "next";
import { retrieveCustomer } from "@lib/data/customer";
import { redirect } from "next/navigation";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Log In",
  description: "Log in to see your orders and check out faster.",
};

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { countryCode } = await params;
  const { next } = await searchParams;
  const destination = `/${countryCode}/${next === "checkout" ? "checkout" : "account"}`;

  // Checked against the backend, like the account layout. An expired token has
  // no customer, so the form is shown instead of redirecting back and forth.
  const customer = await retrieveCustomer().catch(() => null);
  if (customer) {
    redirect(destination);
  }

  return <LoginForm countryCode={countryCode} destination={destination} />;
}
