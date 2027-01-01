import { BRANDING } from "@/config";
import { InfoPage } from "@/feature/info/InfoPage";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Us",
  description: `${BRANDING.title} is an online store that delivers across Bangladesh with Cash on Delivery.`,
};

export default async function AboutPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <InfoPage
      countryCode={countryCode}
      title="About Us"
      intro={`${BRANDING.title} is an online store that delivers across Bangladesh.`}
    >
      <p>
        We sell products in different categories, and you can see them all in{" "}
        <Link href={`/${countryCode}/shop`}>the shop</Link>. Each product page
        shows the price, the available options and whether the item is in stock.
      </p>

      <h2>What you can expect</h2>
      <ul>
        <li>
          <strong>Authentic products:</strong> we source them from official
          brands.
        </li>
        <li>
          <strong>Cash on Delivery:</strong> you pay when your order arrives.
        </li>
        <li>
          <strong>Fast delivery:</strong> 24–48 hours in Dhaka and 2–4 days in
          the rest of Bangladesh. Dhaka also has{" "}
          <Link href={`/${countryCode}/shipping-policy`}>
            same-day delivery
          </Link>
          .
        </li>
        <li>
          <strong>30-day returns:</strong> send back unused items for{" "}
          <Link href={`/${countryCode}/return-policy`}>a swap or a refund</Link>
          .
        </li>
        <li>
          <strong>24/7 support:</strong>{" "}
          <Link href={`/${countryCode}/contact`}>contact us</Link> at any time.
        </li>
      </ul>

      <h2>With or without an account</h2>
      <p>
        You can order as a guest. With an account you can also save your
        addresses and follow your orders. The wishlist works either way: it is
        saved in your browser, or in your account once you sign in.
      </p>
    </InfoPage>
  );
}
