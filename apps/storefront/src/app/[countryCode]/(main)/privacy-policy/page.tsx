import { BRANDING } from "@/config";
import { InfoPage } from "@/feature/info/InfoPage";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Which personal details this store collects, what they are used for, and what is saved in your browser.",
};

const BROWSER_STORAGE = [
  { what: "Your sign-in", kept: "7 days, or until you log out" },
  { what: "Your cart", kept: "7 days" },
  {
    what: "A random ID that keeps your cart and account pages up to date",
    kept: "1 day",
  },
  {
    what: "Your name, email address and phone number while you create an account",
    kept: "Until the account is ready, at most 1 day",
  },
  {
    what: "Your email address while you verify it",
    kept: "At most 1 hour",
  },
  {
    what: "A code that connects your browser to a sign-in with Google or Facebook",
    kept: "Until you are signed in, at most 10 minutes",
  },
  {
    what: "Your wishlist while you are signed out, and your light or dark theme",
    kept: "Until you clear your browser data",
  },
];

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;

  return (
    <InfoPage
      countryCode={countryCode}
      title="Privacy Policy"
      intro={`This page explains which personal details ${BRANDING.title} collects, what we use them for, and what is saved in your browser.`}
    >
      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>When you order:</strong> your name, email address, phone
          number, delivery address, billing address and what you bought. This is
          the same with or without an account.
        </li>
        <li>
          <strong>When you cancel or return an order:</strong> the reason and
          the note you give us.
        </li>
        <li>
          <strong>When you create an account:</strong> your name, email address,
          phone number and password. We store the password in a scrambled form
          that we can&apos;t read. Your account also keeps your orders, the
          addresses you save and your wishlist. When you sign in, the wishlist
          from your browser moves to your account.
        </li>
        <li>
          <strong>If you sign in with Google:</strong> when the store offers
          this, Google gives us your name, email address, profile picture
          address and Google account number. We never see your Google password.
        </li>
        <li>
          <strong>If you sign in with Facebook:</strong> when the store offers
          this, Facebook gives us your name, email address and an account number
          for this store. We never see your Facebook password.
        </li>
        <li>
          <strong>When you review a product:</strong> your rating and text. If
          we publish the review, everyone can see it with your first name and
          the first letter of your last name. You can change or delete it on the
          product page.
        </li>
        <li>
          <strong>When you join the newsletter:</strong> your email address.
        </li>
        <li>
          <strong>When you contact us:</strong> your name, email address and
          message. We save what you send with the contact form, so we can answer
          you.
        </li>
      </ul>
      <p>
        We never see or store your card, bank or mobile wallet details. If
        online payment is available and you choose it, you enter them on the
        page of the payment company SSLCommerz. It gets your name, email
        address, phone number and address, the names of the products and the
        amount. We keep the payment reference and the method you used.
      </p>

      <h2>What we use it for</h2>
      <ul>
        <li>
          We use your order details to prepare and deliver your order, collect
          the payment and answer your questions. The courier gets the name,
          phone number and address it needs to deliver the parcel.
        </li>
        <li>
          We use your account details to sign you in, fill in your address at
          checkout and show your orders.
        </li>
        <li>
          When this store sends email, we use your address for updates about
          your orders and returns, password reset links and verification codes.
          The email service that delivers them receives your address and the
          email.
        </li>
        <li>
          We use your newsletter email address to send news about new products,
          restocks and member prices. You can unsubscribe at any time by{" "}
          <Link href={`/${countryCode}/contact`}>contacting us</Link>.
        </li>
      </ul>

      <h2>Error reports</h2>
      <p>
        When something breaks, the store may send a technical report to an error
        monitoring service, so that we can fix it. We remove email addresses,
        phone numbers and sign-in details from these reports first.
      </p>

      <h2>What is saved in your browser</h2>
      <p>
        We use cookies and browser storage only to make the store work. The site
        has no advertising or analytics trackers.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">What</th>
            <th scope="col">How long</th>
          </tr>
        </thead>
        <tbody>
          {BROWSER_STORAGE.map(({ what, kept }) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>{kept}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Who can open your order page</h2>
      <p>
        If you order with an account, only you can open the order, after signing
        in. If you order as a guest, anyone with the link to your confirmation
        page can open it. That page shows your name, city and items, but hides
        your street and phone number.
      </p>
      <p>
        On the <Link href={`/${countryCode}/track-order`}>Track Order</Link>{" "}
        page, anyone who knows an order number and the email address or phone
        number used for it can see the items, total and delivery progress, but
        not the name or address.
      </p>

      <h2>Changing or deleting your details</h2>
      <p>
        You can change your name, phone number, password and saved addresses in{" "}
        <Link href={`/${countryCode}/account`}>your account</Link>. For anything
        else, such as a new email address or deleting your account,{" "}
        <Link href={`/${countryCode}/contact`}>contact us</Link>.
      </p>
    </InfoPage>
  );
}
