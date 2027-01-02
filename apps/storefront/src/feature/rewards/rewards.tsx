"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FormMessage,
  type FormMessageValue,
} from "@/feature/account/form-message";
import { ShareButton } from "@/feature/shop/share-button";
import { SITE_URL } from "@/config/site";
import type { Loyalty, LoyaltyEntry, LoyaltyProgram } from "@lib/api/loyalty";
import {
  useAddReferral,
  useCreateVoucher,
  useLoyalty,
} from "@lib/hooks/api/use-loyalty";
import { isInviteCode } from "@lib/util/invite-code";
import { convertToLocale } from "@lib/util/money";
import { useState, type FormEvent, type ReactNode } from "react";
import { CopyButton } from "./copy-button";
import { describeFirstOrder, formatPoints } from "./referral-rule";

const INPUT_CLASS =
  "h-11 w-full rounded-full border-hairline-soft bg-cloud/10 px-5 text-xs sm:w-56";
const SUBMIT_CLASS =
  "h-11 rounded-full bg-ink px-7 text-xs font-semibold text-canvas hover:bg-charcoal";
const LABEL_CLASS = "text-xs font-semibold text-ink";

export function Rewards({ countryCode }: { countryCode: string }) {
  const { data: loyalty, isPending, isFetching, refetch } = useLoyalty();

  if (isPending) {
    return (
      <p role="status" className="text-sm text-mute">
        Loading your rewards...
      </p>
    );
  }

  if (!loyalty) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-ink">
          We couldn&apos;t load your rewards.
        </p>
        <Button
          type="button"
          disabled={isFetching}
          onClick={() => refetch()}
          className={SUBMIT_CLASS}
        >
          Try again
        </Button>
      </div>
    );
  }

  const { program, vouchers } = loyalty;

  return (
    <div className="space-y-10 font-sans">
      {program.is_enabled ? (
        <>
          <Balance program={program} balance={loyalty.balance} />
          <SwapForm program={program} balance={loyalty.balance} />
        </>
      ) : (
        <p className="text-sm text-ink">
          Rewards are switched off right now.
          {vouchers.length > 0 && " You can still use your vouchers."}
        </p>
      )}

      <Vouchers vouchers={vouchers} />

      {program.is_enabled && program.referral_points > 0 && (
        <Invite loyalty={loyalty} countryCode={countryCode} />
      )}
      {program.is_enabled && <History entries={loyalty.entries} />}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-display uppercase tracking-wider text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

interface PointsProps {
  program: LoyaltyProgram;
  balance: number;
}

function Balance({ program, balance }: PointsProps) {
  const money = (amount: number) =>
    convertToLocale({ amount, currency_code: program.currency_code });

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-hairline-soft p-6">
        <h2 className="text-xs font-semibold text-mute">Your balance</h2>
        <p className="mt-1 text-3xl font-bold text-ink">
          {formatPoints(balance)}
        </p>
        <p className="mt-1 text-sm text-mute">
          {balance < 0
            ? "A return took back points you had already used. New points fill this up first."
            : `Worth ${money(balance * program.point_value)}`}
        </p>
      </div>
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink/80">
        <li>
          You get 1 point for each {money(program.spend_per_point)} you spend on
          products, after discounts. Delivery costs don&apos;t count.
        </li>
        <li>
          Points arrive when your order is delivered. If you return products,
          their points are taken back.
        </li>
        <li>
          Only orders in {program.currency_code.toUpperCase()} that you place
          while signed in count.
        </li>
      </ul>
    </section>
  );
}

function SwapForm({ program, balance }: PointsProps) {
  const createVoucher = useCreateVoucher();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<FormMessageValue>(null);

  const min = Math.max(1, program.min_redeem_points);
  const points = Number(value);
  const isValid =
    Number.isInteger(points) && points >= min && points <= balance;
  const money = (amount: number) =>
    convertToLocale({ amount, currency_code: program.currency_code });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (createVoucher.isPending) return;
    if (!isValid) {
      setMessage({
        type: "error",
        text: `Enter a whole number from ${min} to ${Math.floor(balance)}.`,
      });
      return;
    }
    setMessage(null);
    createVoucher.mutate(points, {
      onSuccess: ({ code, amount }) => {
        setValue("");
        setMessage({
          type: "success",
          text: `Your voucher ${code} for ${money(amount)} is ready.`,
        });
      },
      onError: (error) => setMessage({ type: "error", text: error.message }),
    });
  };

  return (
    <Section title="Swap points">
      <p className="text-sm text-ink/80">
        Swap points for a voucher and use it in your cart. A voucher works once,
        and anything left over is lost. If that order is cancelled, you get the
        points back.
      </p>
      {balance >= min ? (
        <form method="post" noValidate onSubmit={handleSubmit}>
          <label htmlFor="swap-points" className={LABEL_CLASS}>
            Points to swap
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Input
              id="swap-points"
              type="number"
              inputMode="numeric"
              min={min}
              max={balance}
              step={1}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-describedby="swap-points-help"
              className={INPUT_CLASS}
            />
            <Button
              type="submit"
              disabled={createVoucher.isPending || !value}
              className={SUBMIT_CLASS}
            >
              {createVoucher.isPending ? "Swapping..." : "Get voucher"}
            </Button>
          </div>
          <p id="swap-points-help" className="mt-2 text-xs text-mute">
            {isValid
              ? `You get a voucher for ${money(points * program.point_value)}.`
              : `From ${formatPoints(min)}. Each point is worth ${money(program.point_value)}.`}
          </p>
        </form>
      ) : (
        <p className="text-sm text-mute">
          You can swap from {formatPoints(min)}.
        </p>
      )}
      <FormMessage message={message} />
    </Section>
  );
}

function Vouchers({ vouchers }: Pick<Loyalty, "vouchers">) {
  if (vouchers.length === 0) return null;

  return (
    <Section title="Your vouchers">
      <ul className="divide-y divide-hairline-soft rounded-xl border border-hairline-soft">
        {vouchers.map(({ code, amount, currency_code }) => (
          <li
            key={code}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0">
              <p className="text-sm font-bold break-all text-ink select-all">
                {code}
              </p>
              <p className="text-xs text-mute">
                {convertToLocale({ amount, currency_code })} off, works once
              </p>
            </div>
            <CopyButton value={code} label={`voucher ${code}`} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

interface InviteProps {
  loyalty: Loyalty;
  countryCode: string;
}

function Invite({ loyalty, countryCode }: InviteProps) {
  const { program, referral } = loyalty;
  const link = `${SITE_URL}/${countryCode}/register?ref=${encodeURIComponent(referral.code)}`;

  return (
    <Section title="Invite friends">
      <p className="text-sm text-ink/80">
        Share your link. When a new customer opens an account with it and their{" "}
        {describeFirstOrder(program)} is delivered, you both get{" "}
        {formatPoints(program.referral_points)}.
      </p>
      <p className="rounded-2xl border border-hairline-soft p-4 text-sm break-all text-ink select-all">
        {link}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <CopyButton value={link} label="invite link" />
        <ShareButton title="Join me here" url={link} />
      </div>
      <p className="text-xs text-mute">
        Friends who joined: {referral.friends}. Friends you got points for:{" "}
        {referral.rewarded}.
      </p>
      <ReferralForm canAdd={loyalty.can_add_referral} />
    </Section>
  );
}

function ReferralForm({ canAdd }: { canAdd: boolean }) {
  const addReferral = useAddReferral();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<FormMessageValue>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (addReferral.isPending) return;
    const value = code.trim();
    if (!isInviteCode(value)) {
      setMessage({
        type: "error",
        text: "An invite code has 4 to 20 letters and numbers.",
      });
      return;
    }
    setMessage(null);
    addReferral.mutate(value, {
      onSuccess: () =>
        setMessage({ type: "success", text: "The invite code is saved." }),
      onError: (error) => setMessage({ type: "error", text: error.message }),
    });
  };

  return (
    <div className="space-y-3">
      {canAdd && (
        <form method="post" noValidate onSubmit={handleSubmit}>
          <label htmlFor="invite-code" className={LABEL_CLASS}>
            Did a friend invite you? Enter their code
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Input
              id="invite-code"
              value={code}
              maxLength={20}
              autoComplete="off"
              onChange={(event) => setCode(event.target.value)}
              className={INPUT_CLASS}
            />
            <Button
              type="submit"
              disabled={addReferral.isPending || !code.trim()}
              className={SUBMIT_CLASS}
            >
              {addReferral.isPending ? "Saving..." : "Save code"}
            </Button>
          </div>
        </form>
      )}
      <FormMessage message={message} />
    </div>
  );
}

const describeEntry = ({ type, points }: LoyaltyEntry) => {
  switch (type) {
    case "earned":
      return points < 0 ? "Points taken back" : "Points for an order";
    case "redeemed":
      return "Swapped for a voucher";
    case "voucher_returned":
      return "Points back from a voucher";
    case "referral":
      return points < 0 ? "Invite points taken back" : "Points for an invite";
    case "adjusted":
      return "Changed by the store";
  }
};

function History({ entries }: Pick<Loyalty, "entries">) {
  return (
    <Section title="History">
      {entries.length === 0 ? (
        <p className="text-sm text-mute">No points yet.</p>
      ) : (
        <ul className="divide-y divide-hairline-soft">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start justify-between gap-4 py-3"
            >
              <div className="min-w-0 text-sm text-ink">
                <p>
                  {describeEntry(entry)}
                  {entry.order_display_id !== null &&
                    `, order #${entry.order_display_id}`}
                </p>
                {entry.note && (
                  <p className="text-xs break-words text-mute">{entry.note}</p>
                )}
                <p className="text-xs text-mute">
                  {new Date(entry.created_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              <p className="shrink-0 text-sm font-bold text-ink">
                {entry.points > 0 && "+"}
                {entry.points.toLocaleString("en-US")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
