import type { PublicOrder } from "@/lib/data/orders";
import { cn } from "@/lib/utils";
import { IconCheck, IconClock } from "@tabler/icons-react";
import { formatOrderDate } from "./order-status";

type TimelineOrder = Pick<
  PublicOrder,
  | "status"
  | "fulfillment_status"
  | "created_at"
  | "canceled_at"
  | "fulfillments"
>;

type TimelineStep = {
  status: string;
  description: string;
  done: boolean;
  date?: string | Date | null;
};

function getTimeline(order: TimelineOrder): TimelineStep[] {
  const placed = {
    status: "Order Placed",
    description: "Your order has been placed.",
    done: true,
    date: order.created_at,
  };

  if (order.status === "canceled") {
    return [
      placed,
      {
        status: "Cancelled",
        description: "This order was cancelled.",
        done: true,
        date: order.canceled_at,
      },
    ];
  }

  const fulfillments = (order.fulfillments ?? []).filter((f) => !f.canceled_at);
  const lastDate = (key: "packed_at" | "shipped_at" | "delivered_at") =>
    fulfillments
      .map((f) => f[key])
      .filter((date) => date !== null)
      .sort()
      .at(-1);

  const status = order.fulfillment_status;
  const delivered = status === "delivered";
  const shipped =
    delivered || status === "shipped" || status === "partially_delivered";
  const packed =
    shipped || status === "fulfilled" || status === "partially_shipped";

  return [
    placed,
    {
      status: "Packed",
      description: "Your items are packed and ready to be handed over.",
      done: packed,
      date: lastDate("packed_at"),
    },
    {
      status: "Shipped",
      description: "The courier has your package.",
      done: shipped,
      date: lastDate("shipped_at"),
    },
    {
      status: "Delivered",
      description: "Your package has been delivered.",
      done: delivered,
      date: lastDate("delivered_at"),
    },
  ];
}

export function OrderTimeline({ order }: { order: TimelineOrder }) {
  const timeline = getTimeline(order);

  return (
    <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6">
      <h3 className="text-sm font-bold uppercase tracking-wider text-ink dark:text-canvas border-b border-hairline-soft/80 pb-3 mb-6 font-sans">
        Order Progress Timeline
      </h3>

      {/* Vertical timeline steps */}
      <div className="relative border-l border-hairline pl-6 ml-3 space-y-8">
        {timeline.map((step, idx) => {
          const isCurrent =
            step.done &&
            (idx === timeline.length - 1 || !timeline[idx + 1].done);
          return (
            <div key={idx} className="relative">
              {/* Circle Bullet icon */}
              <div
                className={cn(
                  "absolute -left-8.75 top-0 w-6 h-6 rounded-full flex items-center justify-center border text-[9px] font-bold z-10 transition-colors duration-300",
                  step.done
                    ? isCurrent
                      ? "bg-ink text-canvas border-ink"
                      : "bg-emerald-600 border-emerald-600 text-canvas"
                    : "bg-canvas dark:bg-zinc-950 border-hairline text-mute",
                )}
              >
                {step.done ? (
                  <IconCheck size={10} className="stroke-3" />
                ) : (
                  <IconClock size={10} />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <h4
                    className={cn(
                      "text-xs font-bold font-sans",
                      step.done ? "text-ink dark:text-canvas" : "text-mute",
                    )}
                  >
                    {step.status}
                  </h4>
                  <span className="text-[10px] text-mute font-sans">
                    {step.done
                      ? step.date && formatOrderDate(step.date, true)
                      : "Pending"}
                  </span>
                </div>
                <p className="text-[11px] text-mute font-sans leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
