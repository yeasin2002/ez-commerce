import type { Metadata } from "next";
import { ProfileForm } from "@/feature/account";
import { joinFullName } from "@/feature/account/full-name";
import { retrieveCustomer } from "@/lib/data/customer";

export const metadata: Metadata = {
  title: "Your Profile",
};

export default async function ProfileSettingsPage() {
  const customer = await retrieveCustomer();

  // The account layout redirects visitors who are not signed in
  if (!customer) return null;

  return (
    <div className="space-y-8">
      {/* Title */}
      <div className="pb-4 border-b border-hairline-soft">
        <h1 className="text-4xl font-display uppercase tracking-wider text-ink dark:text-canvas">
          Profile Settings
        </h1>
        <p className="text-xs text-mute mt-1 font-sans">
          Update your personal information and contact details.
        </p>
      </div>

      <ProfileForm
        fullName={joinFullName(customer)}
        phone={customer.phone ?? ""}
        email={customer.email}
      />
    </div>
  );
}
