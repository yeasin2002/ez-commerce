import { PersonalisationLine } from "@/components/shared/personalisation-line";
import { Button } from "@/components/ui/button";
import { BRANDING } from "@/config";
import {
  AddressLines,
  formatOrderDate,
  getPaymentStatus,
  PrintButton,
} from "@/feature/account";
import { retrieveOwnOrder } from "@/lib/data/orders";
import { getStoreContent } from "@/lib/data/store-content";
import { convertToLocale } from "@/lib/util/money";
import { getOrderProvider, PAYMENT_LABELS } from "@lib/util/payment";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Invoice",
  robots: { index: false },
};

interface PageProps {
  params: Promise<{ countryCode: string; id: string }>;
}

export default async function InvoicePage({ params }: PageProps) {
  const { countryCode, id } = await params;
  const [order, { store_details }] = await Promise.all([
    retrieveOwnOrder(id),
    getStoreContent(),
  ]);
  if (!order) notFound();

  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: order.currency_code });
  const totals = [
    { label: "Subtotal", amount: order.item_subtotal },
    ...(order.discount_subtotal > 0
      ? [{ label: "Discount", amount: -order.discount_subtotal }]
      : []),
    { label: "Delivery", amount: order.shipping_subtotal },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-5 py-8 font-sans text-xs print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button
          asChild
          variant="outline"
          className="h-10 rounded-full px-5 text-xs font-semibold"
        >
          <Link href={`/${countryCode}/account/orders/details/${id}`}>
            Back to order
          </Link>
        </Button>
        <PrintButton />
      </div>

      <header className="flex flex-wrap justify-between gap-6 border-b border-black pb-6">
        <div className="space-y-1">
          <p className="text-xl font-bold">{BRANDING.title}</p>
          <p>{store_details.support_email}</p>
          {store_details.phone && <p>{store_details.phone}</p>}
        </div>
        <div className="space-y-1 sm:text-right">
          <h1 className="text-xl font-bold">Invoice #{order.display_id}</h1>
          <p>{formatOrderDate(order.created_at)}</p>
          {order.status === "canceled" && (
            <p className="font-bold">This order is cancelled</p>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
        {order.billing_address && (
          <section className="space-y-1">
            <h2 className="font-bold">Bill to</h2>
            <AddressLines address={order.billing_address} />
          </section>
        )}
        {order.shipping_address && (
          <section className="space-y-1">
            <h2 className="font-bold">Deliver to</h2>
            <AddressLines address={order.shipping_address} />
          </section>
        )}
        <section className="space-y-1">
          <h2 className="font-bold">Payment</h2>
          <p>{PAYMENT_LABELS[getOrderProvider(order)]}</p>
          <p>{getPaymentStatus(order).label}</p>
        </section>
      </div>

      <table className="w-full text-left">
        <thead className="border-b border-black">
          <tr>
            <th scope="col" className="py-2 pr-3">
              Item
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Quantity
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Price
            </th>
            <th scope="col" className="py-2 pl-3 text-right">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {(order.items ?? []).map((item) => (
            <tr
              key={item.id}
              className="break-inside-avoid border-b border-neutral-300 align-top"
            >
              <td className="py-3 pr-3 wrap-break-word">
                <p className="font-bold">{item.product_title ?? item.title}</p>
                {item.variant_title && <p>{item.variant_title}</p>}
                <PersonalisationLine
                  item={item}
                  currencyCode={order.currency_code}
                  className="text-xs text-black"
                />
              </td>
              <td className="px-3 py-3 text-right">{item.quantity}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right">
                {format(item.unit_price)}
              </td>
              <td className="whitespace-nowrap py-3 pl-3 text-right">
                {format(item.unit_price * item.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto w-full max-w-64 break-inside-avoid space-y-2">
        {totals.map(({ label, amount }) => (
          <div key={label} className="flex justify-between">
            <dt>{label}</dt>
            <dd>{format(amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-black pt-2 text-sm font-bold">
          <dt>Total</dt>
          <dd>{format(order.total)}</dd>
        </div>
      </dl>
    </div>
  );
}
