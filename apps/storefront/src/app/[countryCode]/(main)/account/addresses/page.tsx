import type { Metadata } from "next";
import { AddressBook } from "@/feature/account";
import { retrieveCustomer } from "@/lib/data/customer";
import { listRegions } from "@/lib/data/regions";

export const metadata: Metadata = {
  title: "Your Addresses",
};

interface PageProps {
  params: Promise<{
    countryCode: string;
  }>;
}

export default async function AddressesPage({ params }: PageProps) {
  const { countryCode } = await params;
  const [customer, regions] = await Promise.all([
    retrieveCustomer(),
    listRegions(),
  ]);

  // The account layout redirects visitors who are not signed in
  if (!customer) return null;

  const countries = regions
    .flatMap((region) => region.countries ?? [])
    .map((country) => ({
      code: country.iso_2 ?? "",
      name: country.display_name ?? "",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AddressBook
      addresses={customer.addresses}
      countries={countries}
      defaultCountryCode={countryCode.toLowerCase()}
    />
  );
}
