import type { OrderReturn } from "@/lib/data/orders";
import { cn } from "@/lib/utils";
import { getOrderProvider, isOnlinePayment } from "@lib/util/payment";
import { HttpTypes } from "@medusajs/types";

type OrderState = Pick<
  HttpTypes.StoreOrder,
  "status" | "payment_status" | "fulfillment_status" | "payment_collections"
>;

const STYLES = {
  green:
    "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50",
  blue: "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-900/50",
  amber:
    "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-900/50",
  gray: "bg-gray-50 dark:bg-gray-900/30 text-gray-500 dark:text-gray-400 border-gray-100 dark:border-gray-800",
  purple:
    "bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400 border-purple-100 dark:border-purple-900/50",
};

type StatusDisplay = { label: string; style: keyof typeof STYLES };

export function getOrderStatus(order: OrderState): StatusDisplay {
  if (order.status === "canceled") return { label: "Cancelled", style: "gray" };

  switch (order.fulfillment_status) {
    case "delivered":
      return { label: "Delivered", style: "green" };
    case "partially_delivered":
      return { label: "Partly delivered", style: "blue" };
    case "shipped":
      return { label: "Shipped", style: "blue" };
    case "partially_shipped":
      return { label: "Partly shipped", style: "blue" };
    case "fulfilled":
    case "partially_fulfilled":
      return { label: "Packed", style: "amber" };
    default:
      return { label: "Processing", style: "amber" };
  }
}

// Cash that has not been captured is still to be paid on delivery. An online
// payment that has not been captured is being checked by the store.
export function getPaymentStatus(order: OrderState): StatusDisplay {
  switch (order.payment_status) {
    case "captured":
      return { label: "Paid", style: "green" };
    case "partially_captured":
      return { label: "Partly paid", style: "amber" };
    case "refunded":
      return { label: "Refunded", style: "purple" };
    case "partially_refunded":
      return { label: "Partly refunded", style: "purple" };
    case "canceled":
      return { label: "Cancelled", style: "gray" };
    default:
      if (order.status === "canceled")
        return { label: "Cancelled", style: "gray" };
      return isOnlinePayment(getOrderProvider(order))
        ? { label: "Being checked", style: "amber" }
        : { label: "Due on delivery", style: "amber" };
  }
}

const RETURN_STATUS: Record<OrderReturn["status"], StatusDisplay> = {
  requested: { label: "Return requested", style: "amber" },
  partially_received: { label: "Partly received", style: "blue" },
  received: { label: "Return received", style: "green" },
  canceled: { label: "Return cancelled", style: "gray" },
};

export const getReturnStatus = ({ status }: Pick<OrderReturn, "status">) =>
  RETURN_STATUS[status];

export function StatusBadge({ label, style }: StatusDisplay) {
  return (
    <span
      className={cn(
        "inline-block text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full font-sans border whitespace-nowrap",
        STYLES[style],
      )}
    >
      {label}
    </span>
  );
}

// Fixed time zone: pages render on the server, and Bangladesh is the main market.
export function formatOrderDate(date: string | Date, withTime = false) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit" }),
    timeZone: "Asia/Dhaka",
  }).format(new Date(date));
}

export function countItems(order: Pick<HttpTypes.StoreOrder, "items">) {
  return (order.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
}
