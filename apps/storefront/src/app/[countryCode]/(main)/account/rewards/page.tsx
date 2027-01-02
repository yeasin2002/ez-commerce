import { Rewards } from "@/feature/rewards/rewards";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rewards",
};

export default async function RewardsPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <div className="space-y-8">
      <div className="pb-4 border-b border-hairline-soft">
        <h1 className="text-4xl font-display uppercase tracking-wider text-ink">
          Rewards
        </h1>
        <p className="text-xs text-mute mt-1 font-sans">
          Your points, vouchers and invites.
        </p>
      </div>

      <Rewards countryCode={countryCode} />
    </div>
  );
}
