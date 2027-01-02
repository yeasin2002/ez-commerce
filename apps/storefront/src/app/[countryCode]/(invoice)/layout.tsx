import LoadError from "@/feature/checkout/LoadError";
import { retrieveCustomer } from "@/lib/data/customer";
import { redirect } from "next/navigation";

// Outside the account layout, so a printed invoice has no header, menu or footer.
export default async function InvoiceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  let customer;
  try {
    customer = await retrieveCustomer();
  } catch {
    // The backend is unreachable. That doesn't mean the customer is signed out.
    return <LoadError />;
  }
  if (!customer) redirect(`/${countryCode}/login`);

  return <main className="flex-1 bg-white text-black">{children}</main>;
}
