import type { StoreContent } from "@/config";
import {
  Clock,
  CreditCard,
  Gift,
  Headphones,
  RotateCcw,
  Shield,
  Star,
  Truck,
} from "lucide-react";

const ICONS = {
  truck: Truck,
  returns: RotateCcw,
  shield: Shield,
  support: Headphones,
  card: CreditCard,
  gift: Gift,
  clock: Clock,
  star: Star,
};

export function ValueProps({
  content,
}: {
  content: StoreContent["value_props"];
}) {
  return (
    <section className="border-y border-hairline-soft py-12">
      <div className="container-page grid grid-cols-2 gap-8 md:grid-cols-4">
        {content.items.map(({ icon, title, text }, i) => {
          const Icon = ICONS[icon] ?? Star;
          return (
            <div key={i} className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-pill bg-cloud">
                <Icon className="h-5 w-5 text-ink" />
              </div>
              <div className="min-w-0 break-words">
                <div className="text-sm font-semibold text-ink">{title}</div>
                <div className="text-xs text-mute mt-1">{text}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
