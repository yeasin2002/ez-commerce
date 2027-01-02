# Store Owner Guide

This guide explains the custom pages inside the store admin (`https://<your-api-domain>/app`, or `http://localhost:9000/app` on a local computer) and what to check before you open the store to customers.

> **Important before you rely on live services**
>
> - The Steadfast courier connection was built from unofficial documentation.
> - SSLCommerz's answer to a repeated refund ID is not documented.
> - Both Steadfast and SSLCommerz must be tried before real use.
> - Nothing has yet been tested against the real SMTP, Google, SSLCommerz, Steadfast, or Sentry services.
> - The Docker images and the GitHub workflow have not been run yet.

---

## Store content

Open **Store content** in the admin menu. It controls your contact details, social links, and homepage texts and pictures.

Each section saves on its own. Click a section title to open it. A badge shows whether it is **Default**, **Edited**, or **Not saved yet**.

The sections are:

- **Store details** — Support email, phone, opening hours, and links to Facebook, Instagram, Twitter, and YouTube. Once saved, store emails use this support email as well. Empty phone, opening hours, or social links stay hidden in the store. Adding an Instagram profile also turns on the Follow link above the Instagram pictures.
- **Hero** — The large picture, eyebrow text, title, italic second line, description, and up to two buttons at the top of the homepage.
- **Promises** — The row of icons below the hero (four fit in a row, up to 8 items).
- **Feature banner** — A picture next to text and up to two buttons.
- **Picture tiles** — Tall pictures that link to a page (three fit in a row, up to 6 items).
- **Moving promo text** — The black bar with moving text (up to 12 items).
- **Instagram pictures** — Section title and square pictures (six fit in a row on a computer, two on a phone, up to 12 items).
- **FAQ** — Intro text and questions and answers at the bottom of the homepage (up to 20 items).

Tips:

- For store page links, leave out the country code (write `/shop`, not `/bd/shop`). External links must start with `https://`.
- Changes show in the store within a minute or two.
- **Reset to default** removes your edits for that section and restores the built-in text and pictures.

---

## Messages

Open **Messages** in the admin menu. Messages sent through the Contact form are saved here.

- Filter the list by **New**, **Resolved**, or **All**.
- Click **Open** on a row to read the full message, sender name, email address, and date.
- Click **Reply by email** to open a reply draft in your email app with the customer's message quoted.
- Click **Mark resolved** when you are done, or **Reopen** if you need to follow up again.

When email is turned on, new messages are also emailed to your support email (or the fallback store notification email).

---

## Reviews

Open **Reviews** in the admin menu. Only **Approved** reviews appear in the store.

- Only customers who have a delivered or completed order containing a product can review it.
- New reviews and edited reviews start as **Pending**.
- Filter by **Pending**, **Approved**, **Rejected**, or **All**.
- Click the product name, customer name, or **Order** link to inspect the context.
- Use **Approve**, **Reject**, or **Delete**. Deleting a review removes it for good and lets the customer write a new one.

---

## Online payments

Open **Online payments** in the admin menu to see payments made through SSLCommerz. Each order paid online also has an **Online payment** box on its order page.

If online payment is not configured, the page says **Online payment is not set up.**

### Test mode warning

When SSLCommerz is in sandbox (test) mode, a yellow warning appears on the **Online payments** page and on those orders:

> Test mode: SSLCommerz takes no real money. Don't send goods for these payments.

Never leave test mode on in an open store.

### What each status means

| Status | What it means |
| --- | --- |
| **Needs a refund** | Money arrived, but it has no order (or an order was cancelled without SSLCommerz confirming the refund). You must check and send the money back. |
| **Paid, creating order** | SSLCommerz confirmed the payment and the store is still trying to create the order. |
| **Paid** | The payment succeeded and is attached to an order. |
| **Refunded** | The payment has been marked as refunded (through the admin or in the SSLCommerz panel). |
| **Not paid yet** | The customer opened the payment page, and the store has not received a confirmed payment yet. |
| **Never paid** | More than 6 hours passed with no confirmed payment. A late confirmation from SSLCommerz is still accepted. |
| **Held for review** *(order page only)* | SSLCommerz marked a completed payment as risky. Check it in the SSLCommerz panel, then capture the payment to accept it or cancel the order to send the money back. |

### Handling "Needs a refund"

The **Online payments** page opens filtered to **Needs a refund** so issues appear first. Each row explains why the money needs to go back.

- **Refund** — Asks SSLCommerz to send the money back to the customer. This cannot be undone.
- **Already refunded** — Use this only if you already sent the money back manually inside the SSLCommerz panel. It sends no money from the store; it only marks the payment as **Refunded**.

Because SSLCommerz's answer to a repeated refund ID is not documented, test a refund in sandbox mode and check the SSLCommerz panel before relying on automatic retries. If the admin says SSLCommerz did not confirm a refund, check the transaction in the SSLCommerz panel before trying again.

---

## Sending an order to Steadfast

When Steadfast is configured, the order page shows a **Steadfast** box on BDT orders that are not cancelled (and on any order that already has a parcel).

- Click **Send to Steadfast** and confirm. Steadfast receives the customer's name, phone number, address, and the unpaid balance to collect as Cash on Delivery (`0` if already paid online).
- The store books one parcel for the whole order and marks the order as shipped with the Steadfast tracking code.
- You can only cancel a parcel inside the Steadfast panel.
- Don't cancel an order in the admin while its parcel is being booked. Customers are blocked from doing this, but the admin's own cancel button is not.
- Requirements:
  - Bangladesh shipping address only, with a valid 11-digit Bangladeshi mobile number (`01...`).
  - Customer name up to 100 characters, address up to 250 characters.
  - BDT currency only.
  - Not a draft order and not cancelled.
  - If the order has a held online payment, check and capture it first.
  - If the order is already packed in multiple packages or only partially packed, cancel those packages first.
- Click **Update status** to pull the latest delivery status from Steadfast.
- If a previous try did not finish, the box shows the invoice number and an **Enter existing parcel** button. Look up that invoice in the Steadfast panel. If Steadfast already created the parcel, enter its Consignment ID and Tracking code and click **Save parcel** instead of sending it twice.

---

## Customer cancellations and returns

Signed-in customers can manage their own orders from their account order page:

- **Cancellation** — Allowed only while the order is `pending`, has not been packed or shipped, has no Steadfast parcel (including an unfinished booking attempt), and has no uncaptured online payment (or captured Cash on Delivery payment). If the customer enters a reason, it appears under **Metadata** on the order page (`cancellation_reason`). If an online payment was captured and the refund did not complete automatically, `refund_due` is saved in **Metadata** and the payment appears under **Online payments** as **Needs a refund**.
- **Returns** — Allowed within **30 days** of delivery for delivered items that are not already part of another return. Return requests show up directly on the order page in the admin for your team to review and process.
- Guest shoppers cannot cancel or request returns online; the policy pages ask them to contact you.

---

## Best sellers

The **Best Selling** sort option in the shop uses real units sold from orders that are not cancelled and not drafts.

A background job updates each product's sold count automatically once an hour. You do not need to edit this by hand.

---

## Brands, colours and sub-categories

- **Brand:** add it once under **Settings > Product Types**, then choose it as the **Type** of each product.
- **Colour:** give the product an option named **Color**.
- **Sub-category:** open **Products > Categories** and place a category under another one.

Shoppers see a filter only when products use it.

---

## Size guides

Open **Size guides**, write a table, and choose the categories it is for. To use a different one for a single product, open that product and choose it there.

---

## Name and number printing

Open a product, switch on printing, and set its price. Check the printed text on the order page before you pack. Percentage discounts also lower the printing price.

---

## Offers

Make the offer under **Promotions** and choose **Automatic**. The shop then explains it by itself. Offers with a code are never shown.

**Promo codes:** make the promotion without **Automatic**, and make sure it's **Active**. Customers type the code in the cart, or in **Order Summary** at checkout.

- **Free delivery:** choose a promotion on shipping, with 100%. It only works at checkout, after the customer chooses a delivery method.
- A new code replaces the old one. Vouchers made from points stay.
- Capital letters matter: `FIRST10` and `first10` are different codes.
- Without a limit or a rule, anyone can use a code as often as they like.

---

## Loyalty points and invitations

This is off until you switch it on. Open **Loyalty**, check the numbers, switch it on and save. Only orders placed after that count.

- **Earning:** customers with an account get points when you mark an order as delivered. At first it's 1 point for every ৳100 paid for products. Returns and cancellations take the points back.
- **Spending:** customers swap points for a voucher in the cart or under **Rewards** in their account. At first 1 point is worth ৳1, from 50 points. A voucher works once, only for that person. If you cancel the order, its points come back.
- **Inviting:** the friend and the person who invited them each get 100 points when the friend's first order of ৳500 or more is delivered. Use 0 points to switch this off.
- **Corrections:** open a customer, scroll to **Loyalty points**, and add or remove points with a reason.

---

## Newsletters and automatic emails

These need your email account (SMTP).

- **Newsletter:** open **News Letter**, write it, send yourself a test, then send it to everyone. It can't be stopped after you press Send.
- **Back in stock:** sent by itself when you add stock.
- **Left cart:** one reminder after 4 hours. A developer can change or switch this off with `CART_REMINDER_HOURS`.

---

## Before you open the store

- [ ] **Email (SMTP) settings** — Fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, and `STORE_NOTIFICATION_EMAIL`. Test that order confirmations, password reset links, contact messages, and return alerts arrive.
- [ ] **Real contact details** — Open **Store content → Store details** and replace the built-in placeholder email and phone number with your real support email, phone, opening hours, and social profile links.
- [ ] **SSLCommerz sandbox payment and refund test, then turn on online payment**
  1. Fill in your sandbox `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` and set `SSLCOMMERZ_SANDBOX=true`.
  2. Test a full payment in the store and confirm the order is created.
  3. Test a refund (including verifying in the SSLCommerz panel how it responds if retried, since SSLCommerz's answer to a repeated refund ID is not documented).
  4. When ready for real money, switch to your live store ID and password, set `SSLCOMMERZ_SANDBOX=false`, and restart the backend.
  5. Ask your developer to run the one-time enable command (`pnpm payments:enable` in `apps/backend`, or the Docker command in [deploy/README.md](../deploy/README.md)) to offer online payment in Bangladesh.
- [ ] **One real Steadfast parcel** — Send one real test parcel from an order page, check the address, COD amount, and tracking code in the Steadfast panel, and verify status updates and the webhook. (Remember: the Steadfast connection was built from unofficial documentation.)
- [ ] **Google login keys (optional)** — Steps: [SOCIAL-LOGIN-SETUP.md](SOCIAL-LOGIN-SETUP.md). Create a Web application OAuth client in Google Cloud, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` on the backend, and set `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true` on the storefront. Test sign-in in a browser. Google login is hidden inside the mobile app.
- [ ] **Facebook login keys (optional)** — Steps: [SOCIAL-LOGIN-SETUP.md](SOCIAL-LOGIN-SETUP.md). Create an app with Facebook Login on developers.facebook.com, set `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, and `FACEBOOK_CALLBACK_URL` on the backend, and set `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=true` on the storefront. Switch the Facebook app to Live, otherwise only you can use it. Test sign-in in a browser.
- [ ] **Domain and https** — Point both your store domain and API domain to your server and make sure https certificates are active. See [deploy/README.md](../deploy/README.md).
- [ ] **Image storage** — Set up an S3-compatible bucket with public read access for product and store content images, and configure `S3_*` and (if not Amazon S3) `MEDUSA_CLOUD_S3_HOSTNAME` / `MEDUSA_CLOUD_S3_PATHNAME`.
- [ ] **Backups** — Set up nightly database backups, copy them off the server, keep them private, enable versioning or backups on your image bucket, and test restoring a backup on a test server. See [deploy/README.md](../deploy/README.md).
- [ ] **New secrets** — Generate fresh random values for `JWT_SECRET`, `COOKIE_SECRET`, `POSTGRES_PASSWORD`, and `STEADFAST_WEBHOOK_TOKEN` (for example with `openssl rand -hex 32`).
- [ ] **Check policy pages and promises** — Read **About Us**, **Shipping Policy**, **Return Policy**, **Terms and Conditions**, **Privacy Policy**, and the homepage **Promises** and **FAQ**. Make sure delivery charges, delivery times (such as same-day Dhaka before 1:00 PM), 30-day returns, "authentic only", and "24/7 support" are all true for your business.
- [ ] **Real products in place of samples** — In production, the initial seed creates sample products as **Drafts** so customers cannot see or order them. Check the seeded shipping prices and add your real products (or edit and publish real ones).
