import { PersonalisationLine } from "@/components/shared/personalisation-line";
import { convertToLocale } from "@lib/util/money";
import Image from "next/image";

interface LineItem {
  id: string;
  title: string;
  product_title?: string | null;
  variant_title?: string | null;
  thumbnail?: string | null;
  quantity: number;
  unit_price: number;
  metadata?: Record<string, unknown> | null;
}

export function LineItems({
  items,
  currencyCode,
}: {
  items: LineItem[];
  currencyCode: string;
}) {
  return (
    <ul className="divide-y divide-hairline-soft/50">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center gap-4 py-4 first:pt-3 last:pb-3"
        >
          <div className="relative w-14 h-14 bg-cloud/50 border border-hairline-soft rounded-lg overflow-hidden shrink-0">
            {item.thumbnail && (
              <Image
                src={item.thumbnail}
                alt=""
                fill
                sizes="56px"
                className="object-cover"
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-ink truncate font-sans">
              {item.product_title || item.title}
            </p>
            {item.variant_title && (
              <p className="text-[10px] text-mute mt-1 font-sans">
                {item.variant_title}
              </p>
            )}
            <PersonalisationLine item={item} currencyCode={currencyCode} />
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] text-mute font-medium block">
              x {item.quantity}
            </span>
            <span className="text-xs font-bold text-ink mt-1 block font-sans">
              {convertToLocale({
                amount: item.unit_price * item.quantity,
                currency_code: currencyCode,
              })}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
