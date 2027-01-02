# Future plan: what to build next

Written on 3 January 2027. This file answers four questions:

1. What do other stores have that we don't?
2. Which features should we add, and in what order?
3. How do we add features and keep the app healthy?
4. How do we bring customers to the store?

[TODO.md](TODO.md) is still the full task list. Codes like "B1" below point to it. To start something, say "do idea 1".

---

## 1. Short answer

**The store already has most normal shopping features.** What's missing is mostly about selling in Bangladesh: cash orders, phone messages, trust and Facebook.

If you only do five things, do these:

1. Send order updates to the customer's phone
2. Check cash orders before you send them
3. Show the delivery price and date on the product page
4. Add WhatsApp and Messenger buttons
5. Make checkout easier: no required email or postcode

**But open the store first.** Real email, a real test payment, a real parcel and real products come before any new feature. See section A in [TODO.md](TODO.md).

---

## 2. What the research found

### Facts about shoppers in Bangladesh

From the government survey for 2024-25 [1]:

| Fact | What it means for us |
|---|---|
| 86.8% of online shoppers use Cash on Delivery | Fake and refused orders are the biggest risk |
| 13.9% use bKash, Nagad or similar, and 3.1% use cards | Mobile money matters much more than cards |
| 70.3% buy clothes, shoes and sports goods online, more than anything else | Starting with sportswear is a good choice |
| People aged 25 to 34 shop online most (24.7%), then 15 to 24 (19.4%) | Make the store and the adverts for them |
| 20.0% of people in cities shop online, and 11.8% in villages | Start with cities, but deliver everywhere |

More facts:

- **Unclear delivery cost** is a big part of customer complaints, says the e-Commerce Association. Some sellers add ৳100–150 later [2].
- **Around 7 of 10 carts are left** without an order, in studies from around the world. In the US, the top reason after "just looking" is extra cost (40%). Then come slow delivery (20%), not trusting the site with a card (19%) and being forced to make an account (18%) [3].

We already do well on two of these: nobody needs an account, and the total is clear at checkout.

### Compared with other stores

✅ = has it, ➖ = partly, ❌ = no, ? = I couldn't confirm it

| Feature | Us | Stores in Bangladesh | Shopify and world stores |
|---|---|---|---|
| Cart, checkout, filters, search, reviews, wishlist | ✅ | ✅ | ✅ |
| Loyalty points | ✅ | ✅ Shajgoj, Aarong | ➖ with an app |
| Cart reminders | ➖ email only | ✅ Zatiq | ✅ email |
| Cash on Delivery | ✅ | ✅ | ➖ |
| Order updates by SMS or WhatsApp | ❌ | ✅ Bitcommerz (SMS) | ➖ with an app |
| Fake-order check | ❌ | ✅ Bitcommerz | ➖ with an app |
| WhatsApp contact | ❌ | ✅ Rokomari, Ryans | ➖ with an app |
| Facebook Pixel (measures adverts) | ❌ | ✅ 6 of the 7 stores I checked | ✅ |
| Bangla | ❌ | ✅ Rokomari | ✅ many languages |
| Advert page with an order form | ❌ | ✅ Bitcommerz | ➖ with an app |
| Customer asks for an exchange | ❌ | ? | ✅ |
| Gift cards | ❌ | ? | ✅ |
| Product bundles | ❌ | ? | ✅ |
| Compare products | ❌ | ✅ Star Tech, Ryans, Othoba | ➖ |
| Monthly payments (EMI) | ❌ | ✅ Star Tech, Othoba | ➖ depends on country |
| Phone app | ➖ not released | ✅ Star Tech, Pickaboo, Rokomari, Othoba | ✅ big stores |
| Staff roles | ❌ | ✅ Bitcommerz | ✅ |

**Where we are ahead:** name and number printing, clear offer texts, points swapped right in the cart, and no monthly platform fee. Zatiq costs ৳599–2,499 a month and Bitcommerz ৳1,299–5,999 [4][5]. We do still pay for a server, messages and repairs.

**Your real competitors are not only Daraz.** They are also Facebook sellers and the small stores made with Zatiq or Bitcommerz. Those tools already have fake-order checks, pixels and courier booking.

---

## 3. Features by importance

**Size:** S = small, M = medium, L = large. **New** = not in TODO.md before.

### Level 1: Most important. These protect your money and build trust

#### 1. Order updates by SMS or WhatsApp (B1) · M
- **What:** a message when the order is placed, sent and delivered.
- **Why:** we only send email, and many buyers mainly use their phone. Ideas 2 and 5 also need this.
- **How:** start with SMS, because it reaches every phone. The plan is ready in [SMS-GUIDE.md](SMS-GUIDE.md). Add WhatsApp later.
- **Cost:** about ৳0.40 for a short SMS. A WhatsApp order message is about $0.0037, or about ৳0.45 [6]. Long and Bangla SMS count as more than one, so WhatsApp can be cheaper for them.
- **You need:** an account with an SMS company. WhatsApp also needs a Meta business account.

#### 2. Check cash orders before sending (D1, D3) · M
- **What:** a "call to confirm" list, a blocked phone list, and a warning for repeated orders. Later, a code sent to the phone.
- **Why:** you pay the courier even when the customer refuses the parcel.
- **How:** build the list, the blocked phones and the warnings first. They don't need SMS.
- **Be careful:** some tools show a customer's history at all couriers. I found no official service for this. Some tools log in to courier websites instead, which may break the courier's rules. Ask Steadfast what they allow.

#### 3. Delivery price and date on the product page (D6) · S
- **What:** "Inside Dhaka ৳80, 1–2 days. Outside Dhaka ৳130, 3–5 days", with your real numbers.
- **Why:** unclear delivery cost is a top complaint here [2]. In a 2017 study, 64% of shoppers looked for it on the product page before adding to the cart [7].
- **How:** read the prices from the delivery settings, so they are always right.

#### 4. WhatsApp and Messenger buttons (D7) · S
- **What:** buttons on product and contact pages. The message already has the product name and link.
- **Why:** many people here are used to asking before they buy.
- **How:** two links, and two new fields in **Store content**. No monthly cost.

#### 5. Easier checkout (D4, D5) · M
- **What:** email and postcode become optional. Add a list of thana or upazila.
- **Why:** every extra field can lose a buyer, and couriers need the area more than the postcode.
- **How:** the postcode and area can be done now. Optional email must wait for idea 1, or those customers get no messages.

#### 6. Show that the business is real (C1, C2, C4) · S
- **What:** your DBID and trade licence number in the footer, a complaint contact, and policies in Bangla.
- **Why:** reports say online businesses must have a DBID. In August 2026 only 1,902 businesses had one [8], so it also makes you look more serious than others. Shajgoj shows its trade licence on its site.
- **You need:** the DBID registration, and a lawyer to check the texts.

### Level 2: Bring more customers and more orders

| # | Feature | Why | How to add it | Size |
|---|---|---|---|---|
| 7 | **Facebook Pixel, Google Analytics and a consent message** (C7, D9) | Shows which adverts bring orders. 6 of the 7 local stores I checked use the pixel | Ask for consent first. Send orders from our server too. Also send "delivered", because a placed cash order isn't a sale yet | M |
| 8 | **Product list for Facebook and Google** (D9) | Adverts show real products, prices and stock | Medusa has a step-by-step guide for this [9] | S |
| 9 | **Bangla language** (B12) | Easier for many buyers. Rokomari uses it | Medusa can already store product and category names in more languages [10]. Buttons and texts are our work. Start with home, product, cart and checkout | L |
| 10 | **Customer photos and "how does it fit?" in reviews** (D8) | Shoppers complain that products don't match the pictures [2]. "Runs small" also means fewer returns | Add photo upload and a fit question. You approve photos before they show | M |
| 11 | **Add orders from Facebook, WhatsApp and phone** (D10) | All orders and stock stay in one place | Medusa's draft orders are already installed. Try them first. Build a simpler page only if they are too slow | S–M |
| 12 | **Advert page for one product** (New) | A visitor from Facebook sees one product and orders on the same page. Bitcommerz sells this to local shops | One page style you can edit, using our normal checkout rules | M |
| 13 | **List of unfinished orders** (New) | Someone typed a phone number but didn't order. Staff can call and help | Save it only after clear notice and consent, and delete it after some days. Check with your lawyer | M |
| 14 | **Pay the delivery charge first** (D2) | Fewer fake orders. One seller tool claims 40–50% fewer refused parcels, but shows no proof [11] | Make it a choice for risky or expensive orders. Needs online payment | M |
| 15 | **"Add ৳200 more for free delivery"** (New) | Helps people buy one more item. Daraz uses free delivery limits | Set the offer under **Promotions**, and show a small bar in the cart | S |

### Level 3: Save time when orders grow

| # | Feature | Why | How to add it | Size |
|---|---|---|---|---|
| 16 | **Many parcels at once, and packing slips** (F3, F4) | One by one is slow from about 20 orders a day | Choose orders in a list, then book and print | M |
| 17 | **Sales report and low-stock alert** (F1, F2) | Shows real profit after refused parcels | Start with sales, refused parcels, best products and low stock | M |
| 18 | **Exchange for another size** (D11) | Clothes often need this, and you keep the sale | Medusa already has exchanges for staff. Add the customer's request form | M |
| 19 | **Check courier money, and return refused stock** (D13, F8) | Finds missing payments and keeps stock right | Compare the Steadfast payment list with our orders | M |
| 20 | **Staff roles and two-step login** (F5, F6) | A packer shouldn't be able to refund | Medusa's ready-made roles need a **paid licence** [12]. Ask for the price, or build a small version | M–L |
| 21 | **Delete my account, and get my data** (C6) | The Personal Data Protection Act 2026 gives people rights over their data [13] | Two buttons in the account, and a clear Privacy Policy | M |

### Level 4: Make the store nicer and sell more kinds of products

| # | Feature | Why | How to add it | Size |
|---|---|---|---|---|
| 22 | **"Bought together" and bundles** (E8) | A jersey with shorts is a bigger order | You choose the products at first. Medusa has a bundle guide | M |
| 23 | **Questions on the product page** (New) | One answer helps every later buyer | Copy how our reviews work: customers ask, staff answer | M |
| 24 | **Flash sale with a timer** (New) | Daraz does this often | Use sale prices with an end date. The timer must be true | S |
| 25 | **Gift vouchers** (E8) | Good for Eid and birthdays | Sell a voucher code. We can reuse parts of the points vouchers | M |
| 26 | **Team and bulk orders** (New) | Teams, schools and offices buy many at once. Rokomari has bulk orders, and we already have name printing | A request form with sizes and names, then staff send a price | M |
| 27 | **Put the shop on the phone screen** (New) | Feels like an app without an app store | Add app details and an icon to the website | S |
| 28 | **Guides and articles** (New) | "How to choose your jersey size" can bring free visitors from Google | Simple article pages that staff can write | M |
| 29 | **Details for each category, and compare** (E1) | Electronics need model and warranty details | Do this before you sell electronics | M |
| 30 | **Product videos** (E7) | Shows the real product | Start with a link to a short video | S |
| 31 | **Pre-orders** (E9) | Sell a new jersey before it arrives | Check the rules for taking money early first | M |

### Level 5: Later, when the store is strong

| # | Feature | When it makes sense | Size |
|---|---|---|---|
| 32 | **Android app, then iPhone** (B18, B19) | When people buy again and again. Do idea 27 first | M–L |
| 33 | **bKash directly, without SSLCommerz** (New) | When many customers pay by bKash. Compare the fees first | M |
| 34 | **Monthly payments, EMI** (E10) | When you sell expensive products | M |
| 35 | **Second courier** (D14) | When Steadfast is weak in some areas | L |
| 36 | **Login with phone number** (B2) | After idea 1 works well | M |
| 37 | **Products in ChatGPT and Google AI** (New) | Shopify stores are added to these by default. Good product details and idea 8 prepare us. ChatGPT shopping may not work for buyers in Bangladesh yet | S |
| 38 | **Live chat or AI helper** (New) | When WhatsApp gets too many messages | M |
| 39 | **Partners who earn from sales** (New) | Pickaboo does this. First try normal promo codes for creators | M |
| 40 | **Other sellers in your store** | Only if you want to become like Daraz. It's a different business, with more rules and risk | L |

### Don't build these now

- **Coins, games and lucky spins.** Fun, but they don't fix trust or delivery.
- **Your own delivery app.** Couriers already do this.
- **Virtual try-on.** Expensive. Size guides and customer photos help first.
- **Big advance payments.** Evaly and others took money early and left many customers without products or refunds. Buyers remember.

---

## 4. The order to follow

| Step | Do this | Go to the next step when |
|---|---|---|
| 1 | Open the store safely: section A in TODO.md | One real order, payment, parcel and refund worked |
| 2 | Ideas 3, 4 and 6, and the first part of 2. They don't need SMS | Customers can see delivery cost and contact you easily |
| 3 | Idea 1, then the rest of 2 and 5 | Messages arrive and fewer parcels are refused |
| 4 | Ideas 7, 8, 10 and 15 | You know which adverts make money |
| 5 | Ideas 9, 11, 12, 13 and 14 | Orders grow every month |
| 6 | Level 3 | Staff work is easy |
| 7 | Choose from levels 4 and 5 by what customers ask for | |

---

## 5. How to add a feature safely

**Before**
1. Write one sentence: who needs it, and which problem it fixes.
2. Check if Medusa or an official guide already has it. This saves the most work.
3. Choose one number that should get better, such as "fewer refused parcels".
4. Make the smallest useful version first.

**While building**

5. One feature at a time, and one commit for each feature.
6. Put a switch on risky features, so you can turn them off. Loyalty points and online payment already work like this.
7. Write tests for anything with money, stock, login or customer data.

**After**

8. Try it on a real phone.
9. Update `TODO.md`, `FEATURES.md` and, if staff use it, `OWNER-GUIDE.md`.
10. Look at your number after 2 to 4 weeks. Keep it, fix it or remove it.

**Good words to give an AI helper:** "Do idea 3 from docs/FUTURE-PLAN.md. Read docs/PROJECT-GUIDE.md first. Make the smallest useful version."

---

## 6. How to keep the app healthy

| When | What to do |
|---|---|
| Every day | Look at new orders, failed payments and messages |
| Every week | Look at error reports, low stock, refused parcels and waiting reviews. Check that a new backup exists |
| Every month | Install small updates. Run `pnpm audit`. Place one test order on a phone. Check delivery prices and policies |
| Every 3 months | Restore a backup on a test server. Remove old staff accounts. Check site speed on a cheap phone. Choose the next ideas |
| Every year | Change passwords and secret keys. Check the domain, licences, DBID, VAT and privacy rules |

**Update rules**

- Make a backup first. The steps are in [deploy/README.md](../deploy/README.md).
- Update all Medusa packages together, to the same version.
- Read the release notes, run all tests, and try checkout before going live.
- Never update just before Eid or a big sale.

**Checked on 3 January 2027**

| Part | We use | Newest |
|---|---|---|
| Medusa | 2.25.8 | 2.25.9 (small update) |
| Next.js | 16.4.6 | 16.5.3 |

The safety check (`pnpm audit`) found no critical problems. It listed 21 high ones, all in one package called `tar`. It comes in through Medusa's build and test tools, not our own code, so the risk for shoppers looks low. Update Medusa, then check again. There are also 22 medium and 6 low ones, which I didn't study one by one.

---

## 7. Marketing plan

### Who to sell to first
People aged 18 to 34 in Dhaka and other cities who like sports and use Facebook. Add teams, schools and offices for bulk orders.

### What to say
Say only things that are true:

- "See the full price before you order."
- "Pay when you receive it."
- "Your name and number on your jersey."
- "Wrong size? We help you change it." Use this only when your policy says so.

### Where to sell

| Place | What to do |
|---|---|
| **Facebook and Instagram** | Main place. Show real product videos, customer photos, and adverts for your best products |
| **Messenger and WhatsApp** | Answer fast. Send the product link, so the order comes through the store |
| **TikTok and Reels** | Short videos: fabric, fit, printing a name, packing an order |
| **Google** | Good product names, real descriptions and size guides |
| **Email, later SMS** | New products and offers, only for people who said yes |
| **Small creators** | Give each one their own promo code, so you can count sales |
| **Happy customers** | Invite a friend, using the loyalty feature that is already built |

### Before you pay for adverts
- [ ] The store works on a phone, from product to order
- [ ] Order messages arrive
- [ ] Delivery cost is clear
- [ ] You call or check cash orders
- [ ] The pixel works (idea 7)
- [ ] Your best products have at least a few real reviews

### First 90 days

| Time | Work |
|---|---|
| Days 1–30 | Sell to friends, local teams and your own page. Fix every problem. Collect real photos and reviews |
| Days 31–60 | Small adverts for 3 to 5 products. Stop the ones that don't bring **delivered** orders |
| Days 61–90 | Spend more on what works. Start invitations, creators and cart reminders |

### Big selling times
Ramadan and both Eids, Pohela Boishakh, winter, 11.11, and big cricket and football events. Before Eid, online shopping became busy from around the middle of Ramadan in 2026 [14]. Prepare stock, staff and courier about 6 weeks before.

### Numbers to watch

| Number | How to count it |
|---|---|
| Orders from 100 visitors | orders ÷ visitors × 100 |
| Delivered orders | delivered ÷ sent × 100 |
| Advert cost for one **delivered** order | advert money ÷ delivered orders |
| Profit for one order | price − product − packing − courier − adverts − refused parcels |
| People who buy again | customers with 2 or more orders ÷ all customers |

**The most important rule:** count delivered orders, not placed orders. An advert can bring 100 cash orders and still lose money.

---

## 8. Decisions I need from you

1. Which SMS company, and how much can you spend each month?
2. Are your real delivery prices and times the same as in the store now?
3. Which WhatsApp number and Facebook page should the buttons open?
4. Do you already have a trade licence and a DBID?
5. Should customers pay the delivery charge first? Never, always, or only for risky orders?
6. What will you sell after sportswear?

---

## 9. Sources, and what I'm not sure about

**How I checked:** I read the public pages of Star Tech, Pickaboo, Rokomari, Aarong, Shajgoj, Othoba and Ryans on 3 January 2027, and the websites of Zatiq and Bitcommerz. I didn't buy anything or log in. A store can have features I didn't see. Chaldal's site didn't open. Daraz, Shopify and the law were mostly read through search summaries.

**Be careful with these**
- **How many parcels are refused:** I found no trusted number for Bangladesh. One seller tool says 20–30%, without proof. Count your own.
- **How many people shop online:** the same survey is reported as 14.4% in one article and 11.6% in another.
- **Laws and VAT:** this isn't legal or tax advice. I couldn't open the official text of the data law. Sources also disagree about VAT for online sales. Ask a lawyer and an accountant.
- **WhatsApp price:** it comes from a message company, not from Meta's own price list. Taka amounts use about ৳120 for $1.
- **The order of the 40 ideas is my own judgement.** It uses the facts above and what the app already has. Your real orders are better proof, so change the order when you learn more.

**Links**
1. [BSS: government survey on online shopping, 2024-25](https://www.bssnews.net/special-stories/391786)
2. [Dhaka Tribune: hidden delivery fees and quality problems](https://www.dhakatribune.com/bangladesh/409462/the-price-puzzle-in-bangladesh%E2%80%99s-booming-online)
3. [Baymard: why people leave their cart](https://baymard.com/lists/cart-abandonment-rate)
4. [Zatiq prices and features](https://www.zatiqeasy.com/pricing)
5. [Bitcommerz features and prices](https://bitcommerz.com/llms.txt)
6. [Gupshup: WhatsApp prices from October 2026](https://partner-docs.gupshup.io/changelog/october-2026)
7. [Baymard: show delivery costs on product pages](https://baymard.com/research-articles/show-shipping-costs-on-product-pages) (an older study, in the US and Europe)
8. [Dhaka Tribune: complaints and DBID numbers, August 2026](https://www.dhakatribune.com/business/418715/over-58-000-e-commerce-complaints-lodged)
9. [Medusa guide: product feed for Meta and Google](https://docs.medusajs.com/resources/how-to-tutorials/tutorials/product-feed)
10. [Medusa: translations in the store](https://docs.medusajs.com/resources/commerce-modules/translation/storefront)
11. [EasySell: cash orders in Bangladesh](https://easysellapp.com/blogs/wiki/bangladesh-ecommerce-bkash-mobile-money-cod-shopify-market-entry-2026) (a company that sells a tool for this)
12. [Medusa: staff roles need an enterprise licence](https://docs.medusajs.com/resources/enterprise/rbac)
13. [TRW: e-commerce law in Bangladesh, 2026](https://trw.co/e-commerce-law-bangladesh-2026/)
14. [BSS: Eid online shopping, March 2026](https://www.bssnews.net/business/369329)

More pages used: [Shajgoj points](https://shop.shajgoj.com/points), [Star Tech EMI](https://www.startech.com.bd/emi-terms), [Shopify gift cards](https://apps.shopify.com/built-in-features/gift-cards), [Daraz flash sale](https://www.daraz.com.bd/flash-sale/), [Shopify and ChatGPT](https://aibusiness.vc/b2b/shopify-chatgpt-agentic-storefronts-what-to-check-2026).
