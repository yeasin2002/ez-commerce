import { cn } from "@/lib/utils";
import { convertToLocale } from "@lib/util/money";
import {
  formatPersonalisation,
  getPersonalisation,
} from "@lib/util/personalisation";

/** The printed text of a cart or order line. Nothing for a normal line. */
export function PersonalisationLine({
  item,
  currencyCode,
  className,
}: {
  item: Parameters<typeof getPersonalisation>[0];
  currencyCode: string;
  className?: string;
}) {
  const personalisation = getPersonalisation(item);
  if (!personalisation) return null;

  const { title, price } = personalisation;
  return (
    <p
      className={cn(
        "text-[10px] text-mute mt-1 font-sans wrap-break-word",
        className,
      )}
    >
      {title}:{" "}
      <span className="font-bold text-ink dark:text-canvas">
        {formatPersonalisation(personalisation)}
      </span>
      {price
        ? ` (+${convertToLocale({ amount: price, currency_code: currencyCode })} each)`
        : null}
    </p>
  );
}
