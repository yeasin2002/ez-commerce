"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { convertToLocale } from "@lib/util/money";
import type {
  PersonalisationOffer,
  PersonalisationText,
} from "@lib/util/personalisation";

const labelClass =
  "text-[11px] font-bold uppercase tracking-wider text-mute";
const inputClass =
  "h-11 w-full rounded-full border border-hairline-soft bg-cloud/10 px-5 text-xs";

/** Asks for the text to print. `text` is null while the buyer doesn't want any. */
export function PersonalisationFields({
  offer,
  currencyCode,
  text,
  onChange,
}: {
  offer: PersonalisationOffer;
  currencyCode: string;
  text: PersonalisationText | null;
  onChange: (text: PersonalisationText | null) => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-hairline-soft p-5">
      <div className="flex items-center gap-3">
        <Checkbox
          id="personalisation"
          checked={!!text}
          onCheckedChange={(checked) =>
            onChange(checked ? { name: "", number: "" } : null)
          }
        />
        <label
          htmlFor="personalisation"
          className="flex-1 cursor-pointer text-xs font-semibold"
        >
          {offer.title}{" "}
          <span className="whitespace-nowrap text-mute">
            {offer.price > 0
              ? `+${convertToLocale({ amount: offer.price, currency_code: currencyCode })} each`
              : "Free"}
          </span>
        </label>
      </div>

      {text && (
        <div className="flex gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <label htmlFor="personalisation-name" className={labelClass}>
              Name
            </label>
            <Input
              id="personalisation-name"
              value={text.name}
              maxLength={offer.name_max}
              autoComplete="off"
              className={inputClass}
              onChange={(event) =>
                onChange({ ...text, name: event.target.value })
              }
            />
          </div>
          {offer.has_number && (
            <div className="w-24 shrink-0 space-y-1.5">
              <label htmlFor="personalisation-number" className={labelClass}>
                Number
              </label>
              <Input
                id="personalisation-number"
                value={text.number}
                maxLength={2}
                inputMode="numeric"
                autoComplete="off"
                className={inputClass}
                onChange={(event) =>
                  onChange({ ...text, number: event.target.value })
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
