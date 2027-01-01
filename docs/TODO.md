# EZ Commerce to-do list

Last checked against the code: 2 January 2027.

- **Part 1:** what is done
- **Part 2:** what is left from your own plan (your BRD, the feature roadmap and the list we agreed on)
- **Part 3:** extra suggestions for an online store in Bangladesh, which were not in your plan
- **Part 4:** the order I suggest

Every open task has a number. To start one, just say its number, for example "do B1".

**Size:** S = small, M = medium, L = large. **Who:** "You" means it needs your account, money, documents or decision.

---

## Part 1: Done

"Done" means the code is written. See section A for what hasn't been tested yet.

**Shopping**
- [x] Homepage that you can edit in the admin
- [x] Shop page with filters for category, price, size and stock, and with sorting
- [x] Search by product name or keyword
- [x] Category and collection pages
- [x] Product page with photos, options, stock status and related products
- [x] Discount prices and product badges
- [x] Cart with promo codes
- [x] Real best-seller sorting in the shop
- [x] Wishlist saved to the customer's account
- [x] Reviews from real buyers, approved by you

**Checkout and orders**
- [x] Checkout with or without an account
- [x] Address form with all districts, and separate delivery prices for inside and outside Dhaka
- [x] Cash on Delivery
- [x] SSLCommerz online payment (switched off until you test it)
- [x] Order tracking for guests and customers
- [x] Cancel and return requests for logged-in customers
- [x] Sending orders to Steadfast from the admin

**Accounts and messages**
- [x] Sign up, login, forgot password and email verification
- [x] Google and Facebook login (need your keys)
- [x] Order emails (need your email account)
- [x] Contact messages in the admin

**Trust and technical**
- [x] About, Shipping, Return, Terms and Privacy pages
- [x] Google search basics: sitemap, page titles and product data
- [x] Limits on password guessing, and safer logins
- [x] Files for live hosting, backups and error reports
- [x] Automatic checks on GitHub (not run yet)

---

## Part 2: Left from your own plan

### A. Before you open the store

| # | Task | Who | Size |
|---|---|---|---|
| A1 | Merge the work into `main` and let GitHub's automatic checks run for the first time | You + developer | S |
| A2 | Run all tests and a full build on the final code. The newest login, payment and Google/Facebook changes were never tested | Developer | M |
| A3 | Connect a real email account (SMTP). Until then, customers get no order emails or password reset links | You + developer | S |
| A4 | Replace the placeholder Gmail address, US phone number and social links in **Store content** | You | S |
| A5 | Try one SSLCommerz payment and one refund in test mode, then switch online payment on | You + developer | S |
| A6 | Send one real parcel with Steadfast, because the connection was built from unofficial instructions | You | S |
| A7 | Add the Google and Facebook keys. Steps: [SOCIAL-LOGIN-SETUP.md](SOCIAL-LOGIN-SETUP.md) | You | S |
| A8 | Buy a domain and server, set up image storage, and try the hosting files for the first time | You + developer | M |
| A9 | Create new passwords and secret keys. Old ones are still visible in the public GitHub history | You + developer | S |
| A10 | Add real products, photos, prices and stock in place of the samples | You | M |
| A11 | Make the promises true or remove them: "officially licensed", 30-day returns, same-day delivery, 24/7 support | You | S |

More detail is in the checklist at the end of [OWNER-GUIDE.md](OWNER-GUIDE.md).

### B. Features still missing

| # | Task | Why | Size |
|---|---|---|---|
| B1 | SMS for order confirmation and shipping. Plan: [SMS-GUIDE.md](SMS-GUIDE.md) | Your plan asks for email or SMS, and only email exists | M |
| B2 | Login with phone number | Your plan lists it as an option. Needs B1 | M |
| B3 | Size guide on product pages | Fewer wrong sizes and returns | S |
| B4 | "Notify me" for sold-out products | Brings customers back. Medusa has a guide for it | M |
| B5 | Buy Now button | Listed in your BRD. Only Add to Cart exists | S |
| B6 | Filters for colour, brand and rating | Listed in your BRD. Needed once you sell more than jerseys | M |
| B7 | Sort by discount | Listed in your BRD | S |
| B8 | Sub-category menu and filter | The admin supports categories inside categories, but the shop menu doesn't show them | M |
| B9 | Live search suggestions that forgive spelling mistakes | Search only runs when submitted | M |
| B10 | Abandoned cart reminders | Medusa has a guide for it | M |
| B11 | Send newsletters | Email addresses are collected, but nothing can be sent | M |
| B12 | Bangla language | The store is English only | L |
| B13 | Invoice download, and a "buy again" button | Also useful for VAT, see C5 | M |
| B14 | Recently viewed products | Helps people find a product again | S |
| B15 | Offers such as "Buy 3, get 1 free", shown clearly in the shop | Medusa can calculate these offers, but the shop doesn't explain them | M |
| B16 | Loyalty points and referrals | Later, when you have repeat customers | L |
| B17 | Name and number printing for jerseys | Only for sportswear, so build it as an option | M |
| B18 | Android app release | The project exists, but still opens a store on your own computer | M |
| B19 | iPhone app | Not started. Needs a Mac and a paid Apple account | L |
| B20 | Show real best sellers on the homepage | That section shows a collection you fill by hand | S |
| B21 | Remove jersey wording from the default homepage texts and footer | You will sell other products too | S |

---

## Part 3: Suggestions that were not in your plan

### C. Rules in Bangladesh

This is research, not legal advice. **Please check each point with a lawyer or accountant**, because the sources sometimes disagree and rules change.

| # | Task | Why | Who | Size |
|---|---|---|---|---|
| C1 | Get a DBID (Digital Business ID) and show it in the footer with your trade licence number | Reports say online businesses need a DBID [1] | You + developer | S |
| C2 | Put the sales, delivery, return and refund terms in Bangla | The 2021 guidelines ask for them in Bangla [2] | You + developer | S |
| C3 | Match the delivery and refund times in the policies to the guidelines | For prepaid orders: hand over to the courier within 48 hours, deliver within 5 days in the same city or 10 days elsewhere. The refund is reported as 10 days, but one report says 7 [2][3] | You | S |
| C4 | Show a complaint contact with a name, phone and email | The guidelines ask for a person who handles complaints [3] | You + developer | S |
| C5 | Ask an accountant about VAT: whether you must register, the rate, and the invoice you must give | I found different rates and limits in different sources, so I can't give a safe number | You | S |
| C6 | Let customers delete their account or ask for a copy of their data, and review the Privacy Policy | A personal data law was published in November 2025, with time to comply [4] | Developer + lawyer | M |
| C7 | Ask for consent before using marketing or tracking cookies | Needed before D9. Same law [4] | Developer | S |

### D. Common problems when selling in Bangladesh

A government survey for 2024-25 found that about 87% of online shoppers use Cash on Delivery [5]. So fake orders, refused parcels and trust matter most.

| # | Task | Problem it solves | Size |
|---|---|---|---|
| D1 | Confirm Cash on Delivery orders with an SMS code, or a "call to confirm" list in the admin | Fake orders and wrong numbers. Needs B1 for the code | M |
| D2 | Ask for the delivery charge in advance on risky or expensive orders | Sellers report far fewer fake orders, but too much advance payment scares customers, so make it optional [6] | M |
| D3 | Warn staff about risky orders: many refused parcels, repeated orders, or a blocked phone number | Courier cost on refused parcels | M |
| D4 | Make email optional at checkout | Email is required now, and many buyers mainly use a phone. Needs B1 | M |
| D5 | Make the postcode optional and add a thana/upazila list | Many people don't know their postcode, and couriers need the area | S |
| D6 | Show the delivery charge and expected date on the product page | Hidden delivery fees are a common complaint [7] | S |
| D7 | WhatsApp and Messenger buttons on product and contact pages | Many people are used to buying through Facebook pages | S |
| D8 | Customer photos in reviews | Shoppers complain that products don't match the pictures | M |
| D9 | Facebook Pixel, Google Analytics and a Facebook/Google product feed | Shows which adverts bring sales. Needs C7 | M |
| D10 | Let staff enter orders from Facebook, WhatsApp or phone in the admin | Medusa has draft orders, so this may only need a simpler screen | M |
| D11 | Exchange requests for a different size | Customers can only ask for a return now | M |
| D12 | "Check the parcel before you pay" policy, if your courier allows it | Builds trust with first-time buyers | S |
| D13 | Report comparing cash collected by Steadfast with your orders | Finds missing courier payments | M |
| D14 | A second courier, such as Pathao or RedX | If Steadfast is down or weak in an area | L |
| D15 | Keep the site fast on slow phones and mobile data | Most shoppers are expected to use phones | M |

### E. Ready for many kinds of products

| # | Task | Why | Size |
|---|---|---|---|
| E1 | Product details that depend on the category | Clothes need fabric and fit; electronics need model and specifications | M |
| E2 | Warranty details, and serial or IMEI numbers on orders | For electronics | M |
| E3 | Different return rules for each category | Underwear, cosmetics and food can't follow one 30-day rule | M |
| E4 | Delivery price by weight or size | One price per order loses money on heavy products | M |
| E5 | Brand pages | Customers often shop by brand | M |
| E6 | Add or update many products from a spreadsheet, with a guide for your format | Medusa has import built in, but it needs your own template | S |
| E7 | Product videos | Shows the real product | S |
| E8 | Bundles and gift cards | Medusa has guides for both | M |
| E9 | Pre-orders | Check the advance payment limits in the guidelines first [3] | M |
| E10 | EMI (monthly payments) for expensive products | Ask SSLCommerz what your account allows | M |

### F. Running the store

| # | Task | Why | Size |
|---|---|---|---|
| F1 | Low-stock alerts for you | You only notice when something is sold out | S |
| F2 | Simple sales report: sales, profit, refused parcels and best products | Helps you decide what to buy | M |
| F3 | Packing slips and bulk printing | Saves time from about 20 orders a day | M |
| F4 | Send many orders to Steadfast at once | They are sent one by one now | M |
| F5 | Staff roles, for example someone who can pack but not refund | Needed when you hire people | M |
| F6 | Two-step login for the admin | Protects the most important account | M |
| F7 | Alert when the site is down, and a backup restore test every few months | You should know before your customers do | S |
| F8 | Return cancelled and refused parcels to stock in one step | Keeps stock numbers right | M |

---

## Part 4: The order I suggest

1. **Open safely:** A1 to A11, and C1 to C5
2. **First month, because of Cash on Delivery:** B1, D1, D4, D5, D6, D7, B21
3. **Sell more:** B3, B4, B5, B10, D8, C7 then D9
4. **Before you add electronics or other products:** E1, E3, E4, B6, B8
5. **When orders grow:** F1 to F4, D3, D13
6. **Later:** B12, B16, B18, B19, D14, E10

If you can only do one big feature next, choose **B1 (SMS)**. Order messages, fake-order checks, phone login and checkout without email all depend on it.

### Decisions I need from you

- Which SMS company do you want to use, and what is your monthly budget?
- Will you ask for the delivery charge in advance? Always, never, or only for some orders?
- What will you sell after jerseys? This decides which of section E comes first.
- Do you want the whole store in Bangla, or only the policies at first?

---

## Where the facts come from

1. [The Daily Star: NID sufficient for securing digital business ID](https://www.thedailystar.net/business/economy/news/nid-sufficient-securing-digital-business-id-3060886)
2. [Mahbub & Company: guidelines on e-commerce business](https://mahbub-law.com/ministry-of-commerce-issues-detailed-guidelines-on-e-commerce-business/) and [The Daily Star: overview of the 2021 guidelines](https://www.thedailystar.net/law-our-rights/news/overview-the-digital-commerce-operation-guidelines-2021-2128871)
3. [TBS: delivery within 5 days](https://www.tbsnews.net/economy/e-commerce-companies-must-deliver-products-within-5-days-govt-270685) and [The Daily Star: consumer redress in e-commerce](https://www.thedailystar.net/law-our-rights/news/consumer-redress-e-commerce-transactions-2191061)
4. [Mahbub & Company: Personal Data Protection Ordinance 2025 for businesses](https://mahbub-law.com/key-highlights-of-the-personal-data-protection-ordinance-2025-for-businesses)
5. [Ittefaq: online shoppers growing (Bureau of Statistics survey)](https://en.ittefaq.com.bd/16795/online-shoppers-growing-in-dhaka)
6. [Future Startup: dealing with fake orders](https://futurestartup.com/2017/01/31/practical-tips-deal-fake-orders-e-commerce-f-commerce/) (sellers' own experience, 2017)
7. [Dhaka Tribune: the price puzzle in Bangladesh's online market](https://www.dhakatribune.com/bangladesh/409462/the-price-puzzle-in-bangladesh%E2%80%99s-booming-online)

These were read as search summaries, not in full. Suggestions without a number come from general e-commerce experience, not from a source.
