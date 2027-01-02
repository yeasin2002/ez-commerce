import { BRANDING } from "@/config";
import { InfoPage } from "@/feature/info/InfoPage";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "The terms for ordering from this store: orders, prices, Cash on Delivery, delivery, returns and accounts.",
};

export default async function TermsPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <InfoPage
      countryCode={countryCode}
      title="Terms and Conditions"
      intro={`These terms apply when you use this website and order from ${BRANDING.title}.`}
    >
      <h2>Your order</h2>
      <p>
        You can order as a guest or with an account. Please check your items,
        address and total before you place the order. The confirmation page
        shows your order number. Keep it, because you need it if you contact us.
      </p>
      <p>
        If you ordered with an account, you can cancel under{" "}
        <Link href={`/${countryCode}/account/orders`}>your orders</Link> until
        we pack the order. To change an order, or to cancel one you placed as a
        guest, <Link href={`/${countryCode}/contact`}>contact us</Link> as soon
        as possible.
      </p>

      <h2>Stock</h2>
      <p>
        You can only order items that are in stock. Putting an item in your cart
        doesn&apos;t reserve it, so it can sell out before you place your order.
      </p>

      <h2>Prices and payment</h2>
      <p>
        Prices in Bangladesh are in taka (BDT). We add the delivery charge at
        checkout. The total you see before you place the order is the amount you
        pay.
      </p>
      <p>
        We accept Cash on Delivery: you pay in cash when your order is
        delivered. If online payment is shown at checkout, you can also pay in
        advance on the page of SSLCommerz. We place your order once the payment
        is confirmed. If we can&apos;t place it, for example because an item
        sold out, we send your money back.
      </p>
      <p>
        If you have a promo code, enter it in your cart or at checkout. The discount shows in
        your order total when the code is valid.
      </p>

      <h2>Delivery</h2>
      <p>
        We deliver only in Bangladesh. The{" "}
        <Link href={`/${countryCode}/shipping-policy`}>Shipping Policy</Link>{" "}
        lists the charges and delivery times.
      </p>

      <h2>Returns</h2>
      <p>
        You can return unused items within 30 days of receiving them. The{" "}
        <Link href={`/${countryCode}/return-policy`}>Return Policy</Link>{" "}
        explains how.
      </p>

      <h2>Your account</h2>
      <p>
        Give your correct details and keep your password to yourself. If you
        think someone else is using your account, change your password and
        contact us.
      </p>

      <h2>Your personal details</h2>
      <p>
        The <Link href={`/${countryCode}/privacy-policy`}>Privacy Policy</Link>{" "}
        explains which details we collect and what we use them for.
      </p>
    </InfoPage>
  );
}
