"use client";

import { useLoyaltyProgram } from "@lib/hooks/api/use-loyalty";
import { isInviteCode, saveInviteCode } from "@lib/util/invite-code";
import { convertToLocale } from "@lib/util/money";
import { Gift } from "lucide-react";
import { useEffect } from "react";
import { describeFirstOrder, formatPoints } from "./referral-rule";

/** Remembers the code of an invite link and says what the new customer gets. */
export function InviteNote({ code }: { code: unknown }) {
  const inviteCode = isInviteCode(code) ? code : null;
  const { data: program } = useLoyaltyProgram(!!inviteCode);

  useEffect(() => {
    if (inviteCode) saveInviteCode(inviteCode);
  }, [inviteCode]);

  if (!inviteCode || !program?.is_enabled || program.referral_points <= 0) {
    return null;
  }

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border p-4 text-xs text-foreground">
      <Gift aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p className="leading-relaxed">
        <strong>A friend invited you.</strong> When your{" "}
        {describeFirstOrder(program)} is delivered, you both get{" "}
        {formatPoints(program.referral_points)}, worth{" "}
        {convertToLocale({
          amount: program.referral_points * program.point_value,
          currency_code: program.currency_code,
        })}
        . For new customers only.
      </p>
    </div>
  );
}
