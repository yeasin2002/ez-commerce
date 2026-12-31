import { InfoPage } from "@/feature/info/InfoPage";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Return Policy",
  description:
    "You can return unused items within 30 days for a swap or a refund. See what you can return and how to do it.",
};

export default async function ReturnPolicyPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <InfoPage
      countryCode={countryCode}
      title="Return Policy"
      intro="You have 30 days from the day you receive your order to return an item for a swap or a refund."
    >
      <h2>What you can return</h2>
      <p>
        The item must be unused. Clothing must be unworn and unwashed, with its
        tags still on.
      </p>

      <h2>How to return an item</h2>
      <ol>
        <li>
          If you ordered with an account, open the order under{" "}
          <Link href={`/${countryCode}/account/orders`}>your orders</Link>{" "}
          within the 30 days and choose <strong>Return items</strong>. If you
          ordered as a guest,{" "}
          <Link href={`/${countryCode}/contact`}>contact us</Link> with your
          order number and the item you want to return. Tell us whether you want
          a swap or a refund.
        </li>
        <li>Wait for our reply before you send anything back.</li>
        <li>We inspect the item when we receive it.</li>
      </ol>

      <h2>Refunds</h2>
      <p>
        We send your refund once we have inspected and approved the returned
        item. It goes back to your original payment method.
      </p>

      <h2>Damaged or wrong items</h2>
      <p>
        If something arrives damaged or isn&apos;t what you ordered,{" "}
        <Link href={`/${countryCode}/contact`}>contact us</Link> with your order
        number and tell us what is wrong.
      </p>
    </InfoPage>
  );
}
