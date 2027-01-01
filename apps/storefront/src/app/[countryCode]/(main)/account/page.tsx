import type { Metadata } from "next";
import {
  countItems,
  formatOrderDate,
  getOrderStatus,
  StatusBadge,
} from "@/feature/account";
import { joinFullName } from "@/feature/account/full-name";
import { retrieveCustomer } from "@/lib/data/customer";
import { listOrders } from "@/lib/data/orders";
import { convertToLocale } from "@/lib/util/money";
import {
  IconArrowRight,
  IconChevronRight,
  IconMapPin,
  IconShoppingBag,
  IconUser,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "next/link";

interface PageProps {
  params: Promise<{
    countryCode: string;
  }>;
}

export const metadata: Metadata = {
  title: "My Account",
};

export default async function AccountOverviewPage({ params }: PageProps) {
  const { countryCode } = await params;
  const [customer, recentOrders] = await Promise.all([
    retrieveCustomer(),
    listOrders(3),
  ]);

  // The account layout redirects visitors who are not signed in
  if (!customer) return null;

  const customerName = joinFullName(customer) || customer.email;
  const orderCount = (customer.orders ?? []).filter(
    (order) => !order.is_draft_order,
  ).length;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="pb-4 border-b border-hairline-soft">
        <h1 className="text-4xl font-display uppercase tracking-wider text-ink dark:text-canvas ">
          Welcome back, <span className="font-bold">{customerName}</span>!
        </h1>
        <p className="text-xs text-mute mt-1 font-sans">
          Here&apos;s what is happening with your account today.
        </p>
      </div>

      {/* Stats Cards Dashboard Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Total Orders */}
        <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-cloud/50 dark:bg-zinc-900 flex items-center justify-center text-ink/70 dark:text-canvas/70 shrink-0">
            <IconShoppingBag size={20} />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-mute block leading-none">
              Total Orders
            </span>
            <span className="text-2xl font-bold text-ink dark:text-canvas block">
              {orderCount}
            </span>
            <Link
              href={`/${countryCode}/account/orders`}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-ink/80 dark:text-canvas/80 hover:text-ink dark:hover:text-canvas uppercase tracking-wider transition-colors font-sans mt-1.5"
            >
              <span>View all orders</span>
              <IconArrowRight size={10} />
            </Link>
          </div>
        </div>

        {/* Card 2: Saved Addresses */}
        <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-cloud/50 dark:bg-zinc-900 flex items-center justify-center text-ink/70 dark:text-canvas/70 shrink-0">
            <IconMapPin size={20} />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-mute block leading-none">
              Saved Addresses
            </span>
            <span className="text-2xl font-bold text-ink dark:text-canvas block">
              {customer.addresses.length}
            </span>
            <Link
              href={`/${countryCode}/account/addresses`}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-ink/80 dark:text-canvas/80 hover:text-ink dark:hover:text-canvas uppercase tracking-wider transition-colors font-sans mt-1.5"
            >
              <span>Manage addresses</span>
              <IconArrowRight size={10} />
            </Link>
          </div>
        </div>

        {/* Card 3: Profile Info */}
        <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-cloud/50 dark:bg-zinc-900 flex items-center justify-center text-ink/70 dark:text-canvas/70 shrink-0">
            <IconUser size={20} />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-mute block leading-none">
              Profile
            </span>
            <span className="text-base font-bold text-ink dark:text-canvas block truncate">
              {customerName}
            </span>
            <Link
              href={`/${countryCode}/account/profile`}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-ink/80 dark:text-canvas/80 hover:text-ink dark:hover:text-canvas uppercase tracking-wider transition-colors font-sans mt-1.5"
            >
              <span>Edit profile</span>
              <IconArrowRight size={10} />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Orders List Card Section */}
      <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6 space-y-4">
        {/* Title bar */}
        <div className="flex items-center justify-between pb-3 border-b border-hairline-soft/80">
          <h2 className="text-base font-bold uppercase tracking-wider text-ink dark:text-canvas font-sans">
            Recent Orders
          </h2>
          <Link
            href={`/${countryCode}/account/orders`}
            className="flex items-center gap-1.5 text-xs font-semibold text-mute hover:text-ink dark:hover:text-canvas transition-colors font-sans"
          >
            <span>View all orders</span>
            <IconArrowRight size={12} />
          </Link>
        </div>

        {/* Orders rows list */}
        <div className="divide-y divide-hairline-soft/50">
          {recentOrders.length === 0 && (
            <p className="text-xs text-mute font-sans py-2">
              You haven&apos;t placed any orders yet.{" "}
              <Link
                href={`/${countryCode}/shop`}
                className="font-bold text-ink dark:text-canvas underline underline-offset-2"
              >
                Start shopping
              </Link>
            </p>
          )}
          {recentOrders.map((order) => (
            <Link
              key={order.id}
              href={`/${countryCode}/account/orders/details/${order.id}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between py-4.5 first:pt-1 last:pb-1 group cursor-pointer hover:bg-cloud/10 dark:hover:bg-zinc-900/30 px-3 -mx-3 rounded-lg transition-colors"
            >
              {/* Product thumbnails & info */}
              <div className="flex items-center gap-4">
                <div className="flex gap-1.5 shrink-0">
                  <div className="w-10 h-10 rounded border border-hairline bg-cloud/50 dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
                    {order.items?.[0]?.thumbnail ? (
                      <Image
                        src={order.items[0].thumbnail}
                        alt=""
                        width={40}
                        height={40}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <IconShoppingBag size={18} className="text-mute" />
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-ink dark:text-canvas font-sans group-hover:text-ink transition-colors">
                    Order #{order.display_id}
                  </h3>
                  <span className="text-[10px] text-mute font-sans mt-0.5 block">
                    {formatOrderDate(order.created_at)}
                  </span>
                </div>
              </div>

              {/* Status badge, items count, final pricing sum */}
              <div className="flex items-center justify-between sm:justify-end gap-6 mt-3 sm:mt-0">
                <StatusBadge {...getOrderStatus(order)} />

                <span className="text-xs text-mute font-semibold font-sans min-w-[70px] text-left sm:text-right">
                  {countItems(order)}{" "}
                  {countItems(order) === 1 ? "Item" : "Items"}
                </span>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-ink dark:text-canvas font-sans text-right">
                    {convertToLocale({
                      amount: order.total,
                      currency_code: order.currency_code,
                    })}
                  </span>
                  <IconChevronRight
                    size={14}
                    className="text-mute group-hover:text-ink dark:group-hover:text-canvas transition-colors hidden sm:block"
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
