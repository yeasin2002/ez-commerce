# SMS guide

**Status: not built yet.** The store only sends email today. This guide explains why SMS helps, which companies you can use, what it costs, where it is needed, and how to build it later.

Prices were checked on 2 January 2027. Check them again before you pay.

- [1. Why you need SMS](#1-why-you-need-sms)
- [2. Where the store will use it](#2-where-the-store-will-use-it)
- [3. Companies and prices](#3-companies-and-prices)
- [4. What it will cost](#4-what-it-will-cost)
- [5. Before you pay](#5-before-you-pay)
- [6. How to build it](#6-how-to-build-it) (for the developer)
- [7. Decisions to make first](#7-decisions-to-make-first)

---

## 1. Why you need SMS

- **Fake orders:** anyone can place a Cash on Delivery order with a wrong number. If the parcel is refused, you can still have to pay the courier. An SMS code proves that the phone number is real.
- **Customers who rarely read email:** many buyers in Bangladesh mainly use their phone. They may never see an order email.
- **Easier checkout:** email is required at checkout now. With SMS it can become optional.
- **Fewer calls:** customers who get their tracking number by SMS don't need to ask where the parcel is.

---

## 2. Where the store will use it

| # | Message | When | Why | Priority |
|---|---|---|---|---|
| 1 | Confirmation code | Customer places a Cash on Delivery order | Stops fake orders and wrong numbers | Must have |
| 2 | Order received | Order is placed | Customer has the order number and total | Must have |
| 3 | Parcel shipped | You send the order to the courier | Customer gets the tracking number and keeps the cash ready | Must have |
| 4 | Order cancelled | Customer or staff cancels | No confusion about the order | Good to have |
| 5 | Refund sent | You refund an online payment | Builds trust | Good to have |
| 6 | New order alert to you | Order is placed | You can react quickly | Good to have |
| 7 | Login code | Customer logs in with a phone number | No password needed | Later |
| 8 | Product is back in stock | Stock arrives | Brings customers back | Later |
| 9 | Cart reminder and offers | Customer left a cart, or you run a sale | More sales. Only for customers who agreed to marketing | Later |

Don't send an SMS for "delivered": the customer already has the parcel, so it only costs money.

### Example messages

Keep each one short, so it counts as one SMS:

```text
Your EZ Commerce code is 482913. It works for 5 minutes. Don't share it.

EZ Commerce: order #1042 received. Total Tk 1,850, cash on delivery. Thank you!

EZ Commerce: order #1042 is on the way. Steadfast tracking: ABC123. Please keep Tk 1,850 ready.
```

---

## 3. Companies and prices

**Two kinds of sender**

- **Number sender ("non-masking"):** the SMS comes from a phone number. Cheaper and quick to start.
- **Store name sender ("masking"):** the SMS shows your store's name. It looks more trustworthy, costs more and needs approval.

### Recommended: Alpha SMS

[sms.bd](https://sms.bd/), also known as sms.net.bd. I suggest it because the first recharge is small, the prices are public and the API is simple and documented. It hasn't been tried with this store.

| Package | Smallest recharge | Number sender | Store name sender | Valid for |
|---|---|---|---|---|
| **Basic (start here)** | ৳1,500 | ৳0.40 | ৳0.64 | 6 months |
| Standard | ৳10,000 | ৳0.38 | ৳0.62 | 6 months |
| Business | ৳22,000 | ৳0.35 | ৳0.60 | 1 year |
| Enterprise | ৳50,000 | ৳0.33 | ৳0.56 | 1 year |
| Platinum | ৳90,000 | ৳0.31 | ৳0.55 | 1 year |

Prices are for one SMS. Unused money is carried forward. The page doesn't mention VAT or other fees, so ask.

The store name sender can have up to 11 letters, numbers and spaces. It needs an NID copy, your trade licence and a form on your letterhead. Approval takes about 6 to 7 business days.

### Other companies

These prices come from search summaries of the companies' own pages, so confirm them.

| Company | Number sender | Store name sender |
|---|---|---|
| [SMSGELY](https://smsgely.com/) | ৳0.35–0.40 | ৳0.55–0.60 |
| [Doer SMS](https://sms.doer.com.bd/) | ৳0.32–0.39 | ৳0.54–0.58 |
| [SMS Gateway](https://www.smsgateway.com.bd/) | ৳0.35 | ৳0.60 |
| [Swift SMS](https://www.astgd.com/swift-sms-sender) | ৳0.35 | ৳0.65 |
| [ZAMAN IT](https://zaman-it.com/sms-api/) | ৳0.40 | from ৳0.55 |
| [Felna](https://www.felnadma.com/bulk-sms-service/rate) | ৳0.25–0.45 | ৳0.45–0.65 |

The lowest prices need a very large recharge. I found no reliable prices for BulkSMSBD, MiMSMS or SSL Wireless.

The prices are close, so choose by reliable delivery, a clear API and good support, not by the last paisa.

---

## 4. What it will cost

With the Basic package and the number sender (৳0.40):

| Orders a month | 3 SMS for each order | Cost a month |
|---|---|---|
| 100 | 300 | ৳120 |
| 500 | 1,500 | ৳600 |
| 1,000 | 3,000 | ৳1,200 |

That is about **৳1.20 for each order**. A ৳1,500 recharge covers about 1,250 orders, if you use it within 6 months. Resent codes cost extra.

**Message length changes the price:**

| Language | Fits in one SMS | Each part of a longer message |
|---|---|---|
| English | 160 characters | 153 |
| Bangla | 70 characters | 67 |

One Bangla letter or a symbol such as ৳ makes the whole message count as Bangla. In English messages, write "Tk".

---

## 5. Before you pay

Ask the company:

- [ ] Is VAT or any other fee added to the price?
- [ ] Does it deliver to all operators, including numbers that changed operator?
- [ ] How many free test SMS do I get?
- [ ] Are codes sent quickly, also at night and during Eid?
- [ ] Are they approved by the BTRC (the telecom regulator)?
- [ ] Can I limit the API key to my server's address?

Then test:

- [ ] Send a test SMS to a Grameenphone, Robi, Banglalink and Teletalk number.
- [ ] Check that it arrives within about 10 seconds.
- [ ] Send one message in Bangla, if you plan to use it.

---

## 6. How to build it

For the developer. File names were checked on 2 January 2027. The files marked "new" don't exist yet.

### Alpha SMS API

From [its API page](https://sms.bd/api). The key is sent as the `api_key` parameter.

| Action | Address |
|---|---|
| Send | `https://api.sms.net.bd/sendsms` with `api_key`, `msg` and `to` |
| Delivery report | `https://api.sms.net.bd/report/request/{id}/` |
| Balance | `https://api.sms.net.bd/user/balance/` |

Send with `POST`, so the key and the customer's number don't end up in web addresses and logs.

### Settings

Add to `apps/backend/.env.template`, `deploy/.env.template` and `deploy/docker-compose.production.yml`. Real values only go in `.env`.

```
# "alpha" turns SMS on. Leave it empty to turn SMS off.
SMS_PROVIDER=
SMS_API_KEY=
# Only for an approved store name
SMS_SENDER_ID=
```

### Step 1: Send an SMS

1. **New** `apps/backend/src/modules/sms/`: a Medusa notification provider, built like `src/modules/smtp/`. Keep everything about Alpha SMS in one client file, so another company only needs a new client.
2. Register it in `apps/backend/medusa-config.ts` beside `smtp`, with `channels: ["sms"]`, only when `SMS_PROVIDER` is set.
3. Use `normalizePhone` from `src/utils/phone.ts`, and accept only Bangladeshi mobile numbers.

### Step 2: Order messages

1. **New** `apps/backend/src/sms/`: the message texts, like `src/emails/`.
2. **New** subscriber `apps/backend/src/subscribers/sms.ts`, like `emails.ts`:

   | Message | Event |
   |---|---|
   | Order received | `order.placed` |
   | Parcel shipped | `shipment.created` |
   | Order cancelled | `order.canceled` |

3. Give each message its own idempotency key, as the emails have, so nobody gets the same SMS twice. Check `src/jobs/retry-emails.ts` as well: it only looks at the `email` channel.
4. A failed SMS must never stop an order.

### Step 3: Confirm Cash on Delivery orders

There are two ways. Option A is safer against fake orders. Option B doesn't need SMS at all.

| | A. Code before the order | B. Staff call after the order |
|---|---|---|
| How | Customer enters a 6-digit code on the last checkout step | New orders wait in a "To confirm" list in the admin |
| Good | Works by itself, and wrong numbers are stopped | No SMS cost, and you talk to the customer |
| Bad | An extra step. If the SMS is late, you can lose the sale | Takes staff time |

If you choose A, also offer B when the code doesn't arrive.

- Check the code **in the backend** before the cart becomes an order, not only on the page. `src/workflows/hooks/refuse-cancelled-payment.ts` already uses the checkout's validate hook. Medusa allows one handler for each hook, so add the check there.
- Save only a hash of the code. Let it expire after 5 minutes, and stop after 5 wrong tries.
- Tie the code to the cart and the phone number, so changing the number needs a new code.

### Step 4: Make email optional at checkout

- `apps/storefront/src/feature/checkout/schema.ts`: email is required now.
- Keep it required for online payment until SSLCommerz works without it.
- Check what needs an email: order emails, guest tracking (already works with a phone number), and accounts.

### Protect it from abuse

Each SMS costs money, so a script that asks for thousands of codes can empty your balance.

- Limit codes with `src/utils/rate-limit.ts`, for example 3 in 15 minutes for each phone number, with another limit for each visitor.
- Set a daily maximum for the whole store.
- Wait 60 seconds before a code can be sent again.
- Warn the owner when the balance is low.
- Never write codes, keys or full phone numbers to the logs. In development, print the code in the terminal instead of sending it, as `emails.ts` does.

### Done when

- [ ] An order sends one "received" SMS, and shipping it sends one "shipped" SMS.
- [ ] A wrong, old or reused code is refused, and so is a code for another number.
- [ ] Orders still work when the SMS company is down.
- [ ] With `SMS_PROVIDER` empty, the store works as it does now.
- [ ] The Privacy Policy says that phone numbers are shared with the SMS company.

---

## 7. Decisions to make first

1. Which company do you want? Suggested: Alpha SMS, Basic package.
2. Number sender or store name? Suggested: start with the number, and apply for the name.
3. English or Bangla? Suggested: English, because it costs less. Many shops write Bangla with English letters.
4. Code for every Cash on Delivery order, or only for a customer's first order? Suggested: only when that number has no delivered order yet.

When you are ready, say: **"Build SMS from docs/SMS-GUIDE.md, steps 1 to 3."**

Related tasks in [TODO.md](TODO.md): B1 (SMS), B2 (phone login), D1 (confirm orders) and D4 (optional email).

---

## Sources

- [Alpha SMS prices](https://sms.bd/Pricing), [Alpha SMS API](https://sms.bd/api) and [store name sender rules](https://sms.net.bd/Masking_SMS)
- Other companies: see the links in the table
