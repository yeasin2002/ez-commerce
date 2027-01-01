import { InfoPage } from "@/feature/info/InfoPage";
import { convertToLocale } from "@lib/util/money";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Shipping Policy",
  description:
    "Delivery areas, charges and times for orders in Bangladesh, including same-day delivery in Dhaka.",
};

// The same charges and times as the shipping options in the backend.
const DELIVERY_OPTIONS = [
  { name: "Dhaka, standard", time: "24–48 hours", charge: 80 },
  { name: "Dhaka, same day", time: "Order before 1:00 PM", charge: 180 },
  { name: "All other districts", time: "2–4 days", charge: 130 },
];

export default async function ShippingPolicyPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <InfoPage
      countryCode={countryCode}
      title="Shipping Policy"
      intro="We deliver to all 64 districts of Bangladesh. The charge depends on your district, and you see it before you place your order."
    >
      <h2>Charges and times</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Delivery</th>
            <th scope="col">Time</th>
            <th scope="col">Charge</th>
          </tr>
        </thead>
        <tbody>
          {DELIVERY_OPTIONS.map(({ name, time, charge }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{time}</td>
              <td>
                {convertToLocale({ amount: charge, currency_code: "bdt" })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The Dhaka options are for addresses in Dhaka district. Choose your
        district at checkout to see the options for your address.
      </p>
      <p>
        Same-day delivery is for orders placed before 1:00 PM. After that,
        choose standard delivery.
      </p>

      <h2>Outside Bangladesh</h2>
      <p>
        We don&apos;t deliver to other countries. You can choose another country
        to see prices in its currency, but you can&apos;t order from there.
      </p>

      <h2>Paying for your delivery</h2>
      <p>
        We add the delivery charge to your order total. With Cash on Delivery,
        you pay the whole amount in cash when your order arrives. If you paid
        online, there is nothing left to pay to the courier.
      </p>

      <h2>Following your order</h2>
      <p>
        Your order number is on the confirmation page. Please keep it. If you
        ordered with an account, you can see when your order is packed, shipped
        and delivered under{" "}
        <Link href={`/${countryCode}/account/orders`}>your orders</Link>.
        Without an account, use{" "}
        <Link href={`/${countryCode}/track-order`}>Track Order</Link> with your
        order number and the email address or phone number you ordered with.
      </p>
      <p>
        If your order is late or you need to correct the address,{" "}
        <Link href={`/${countryCode}/contact`}>contact us</Link> with your order
        number.
      </p>
    </InfoPage>
  );
}
