import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import {
  formatOrderDate,
  getOrderStatus,
  getPaymentStatus,
  StatusBadge,
} from "@/feature/account";
import { listOrders } from "@/lib/data/orders";
import { convertToLocale } from "@/lib/util/money";
import { IconShoppingBag } from "@tabler/icons-react";
import Link from "next/link";
import { redirect } from "next/navigation";

const PAGE_SIZE = 10;

interface PageProps {
  params: Promise<{
    countryCode: string;
  }>;
  searchParams: Promise<{
    page?: string;
  }>;
}

export const metadata: Metadata = {
  title: "Your Orders",
};

export default async function OrderHistoryPage({
  params,
  searchParams,
}: PageProps) {
  const { countryCode } = await params;
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const ordersPath = `/${countryCode}/account/orders`;

  // One extra order tells whether there is a next page
  const result = await listOrders(PAGE_SIZE + 1, (page - 1) * PAGE_SIZE);
  const orders = result.slice(0, PAGE_SIZE);
  const hasNextPage = result.length > PAGE_SIZE;

  if (page > 1 && orders.length === 0) {
    redirect(ordersPath);
  }

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="pb-4 border-b border-hairline-soft">
        <h1 className="text-4xl font-display uppercase tracking-wider text-ink dark:text-canvas">
          Order History
        </h1>
        <p className="text-xs text-mute mt-1 font-sans">
          View and track all your orders.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="border border-hairline-soft rounded-xl p-10 flex flex-col items-center text-center gap-3">
          <IconShoppingBag size={28} className="text-mute" />
          <h2 className="text-sm font-bold text-ink dark:text-canvas font-sans">
            You haven&apos;t placed any orders yet
          </h2>
          <Button
            asChild
            className="mt-2 rounded-full bg-ink hover:bg-charcoal text-canvas px-6 text-xs font-semibold uppercase tracking-wider border-none h-11 font-sans"
          >
            <Link href={`/${countryCode}/shop`}>Start shopping</Link>
          </Button>
        </div>
      ) : (
        <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl overflow-hidden">
          {/* Table Headers (Desktop) */}
          <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 bg-cloud/20 dark:bg-zinc-900/40 border-b border-hairline-soft text-[11px] font-bold uppercase tracking-wider text-mute font-sans">
            <div className="col-span-2">Order</div>
            <div className="col-span-2">Date</div>
            <div className="col-span-2">Payment</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-2 text-right">Total</div>
            <div className="col-span-2 text-right">Action</div>
          </div>

          {/* Orders rows list */}
          <div className="divide-y divide-hairline-soft/60">
            {orders.map((order) => (
              <div
                key={order.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-5 md:p-6 hover:bg-cloud/5 dark:hover:bg-zinc-900/10 transition-colors"
              >
                {/* Column 1: Order ID */}
                <div className="col-span-12 md:col-span-2 flex items-center justify-between md:block">
                  <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-mute font-sans">
                    Order ID
                  </span>
                  <span className="text-xs font-bold text-ink dark:text-canvas font-sans">
                    #{order.display_id}
                  </span>
                </div>

                {/* Column 2: Date */}
                <div className="col-span-12 md:col-span-2 flex items-center justify-between md:block">
                  <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-mute font-sans">
                    Date
                  </span>
                  <span className="text-xs text-ink/80 dark:text-canvas/80 font-sans">
                    {formatOrderDate(order.created_at)}
                  </span>
                </div>

                {/* Column 3: Payment badge */}
                <div className="col-span-12 md:col-span-2 flex items-center justify-between md:block">
                  <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-mute font-sans">
                    Payment
                  </span>
                  <StatusBadge {...getPaymentStatus(order)} />
                </div>

                {/* Column 4: Status badge */}
                <div className="col-span-12 md:col-span-2 flex items-center justify-between md:block">
                  <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-mute font-sans">
                    Status
                  </span>
                  <StatusBadge {...getOrderStatus(order)} />
                </div>

                {/* Column 5: Total price */}
                <div className="col-span-12 md:col-span-2 flex items-center justify-between md:block md:text-right">
                  <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-mute font-sans">
                    Total
                  </span>
                  <span className="text-xs font-bold text-ink dark:text-canvas font-sans">
                    {convertToLocale({
                      amount: order.total,
                      currency_code: order.currency_code,
                    })}
                  </span>
                </div>

                {/* Column 6: Actions button (View Detail link) */}
                <div className="col-span-12 md:col-span-2 flex justify-end">
                  <Link
                    href={`/${countryCode}/account/orders/details/${order.id}`}
                    className="w-full md:w-auto"
                  >
                    <Button
                      variant="outline"
                      className="w-full md:w-auto rounded-full border-hairline hover:bg-cloud/50 hover:text-ink dark:hover:bg-zinc-900 text-xs font-semibold px-5 py-1.5 h-8 cursor-pointer font-sans"
                    >
                      View
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(page > 1 || hasNextPage) && (
        <nav
          aria-label="Order pages"
          className="flex items-center justify-center gap-4"
        >
          {page > 1 && (
            <Button
              asChild
              variant="outline"
              className="rounded-full border-hairline text-xs font-semibold px-5 h-9 font-sans"
            >
              <Link href={`${ordersPath}?page=${page - 1}`}>Newer orders</Link>
            </Button>
          )}
          <span className="text-xs text-mute font-sans">Page {page}</span>
          {hasNextPage && (
            <Button
              asChild
              variant="outline"
              className="rounded-full border-hairline text-xs font-semibold px-5 h-9 font-sans"
            >
              <Link href={`${ordersPath}?page=${page + 1}`}>Older orders</Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
