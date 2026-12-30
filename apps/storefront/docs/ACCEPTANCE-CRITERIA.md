# Acceptance Criteria: Current Delivery Scope

Order of delivery: A (quick fixes), B (checkout), C (account), D (discovery).

**Confirmed by the owner:** Bangladesh (`bd`, BDT) is the main market. Quick fixes come first. Shipping is ৳80 inside Dhaka, ৳130 outside Dhaka and ৳180 same-day express, for `bd` only. The only payment provider is `pp_system_default`, used as Cash on Delivery (COD). There is no email service and no Stripe key.

| Code | Source |
| --- | --- |
| OWN | Owner confirmation above |
| BRD | `BRD-Ecommerce-Platform.md`, by section |
| FT | `FEATURE-TASK.md`, by task |
| FP | `FUTURE-PAGES-DRAFTS.MD`, by section |
| AW; AG, SA, BA-AG | `auth-workflow.md`, by section; root, storefront and backend `AGENTS.md` |
| CODE | Current code before the quick-fix work began, or a Medusa 2.17.2 constraint |
| PROP | Proposed by the analyst; no document states it. Open to change by the owner |

**Applies to every criterion:** new or changed buttons are pill-shaped (AG, SA), pages work on phone, tablet and desktop (BRD 5.9), and backend calls use the SDK or `@lib/data` (AG rule 1).

## A. Quick fixes

### Logout
| ID | Criterion | Source |
| --- | --- | --- |
| QF-01 | Clicking Logout in the account sidebar (desktop and mobile) ends the session: `_medusa_jwt` is removed and the customer lands on `/[countryCode]/login`. | AW 4; CODE: `sidebar.tsx` only logs to the console |
| QF-02 | After logout, opening `/[countryCode]/account` or any page under it, including with the Back button and a reload, leads to login and shows no customer data. | AW 5 |
| QF-03 | After logout, the cart badge and drawer show an empty cart without a manual reload. | CODE: `signout` removes the cart cookie; PROP for the UI refresh |
| QF-04 | If the backend logout call fails, the local session is still removed and the customer still reaches login. | CODE: `signout` |

### Phone verification
| ID | Criterion | Source |
| --- | --- | --- |
| QF-05 | A code is accepted only when the backend confirms it. Any other code, such as `0000` or `123456`, shows an error and no "Verified" screen. | OWN scope; CODE: `verifyPhoneCode` accepts any code of 4+ characters |
| QF-06 | While no SMS provider exists, the page does not say a code was sent, and Resend does not report success. | OWN scope; CODE: the page's resend is a timer |

### Resend code
| ID | Criterion | Source |
| --- | --- | --- |
| QF-07 | Resend on `/otp` and `/verify-email` requests a new verification code (`auth.verification_requested`), not a password reset (`auth.password_reset`). | AW 2D; CODE: `resendVerificationCode` calls `resetPassword` |
| QF-08 | If the request fails, or the session needed to request a code is missing, the page says so and offers a way to sign in again. It never reports success after a failure. | CODE: errors return `success: true`; the Medusa endpoint needs a token |
| QF-09 | Resend is disabled while a request is running. | CODE (existing) |
| QF-10 | Customer-facing text does not mention a "terminal" or claim an email arrived while no email service exists. | OWN; PROP |

### Bangladesh as default region
| ID | Criterion | Source |
| --- | --- | --- |
| QF-11 | With no country in the URL and no geo header, `/` redirects to `/bd` and `/shop?sort=az` to `/bd/shop?sort=az`. | OWN; SA convention 2 |
| QF-12 | Component fallbacks never use `bn` (Brunei), `us` or `gb` when the country is missing. | OWN; CODE: `Header.tsx`, `single-product-Info.tsx`, `regions.ts` |
| QF-13 | An unknown country code, such as `/zz/shop`, never causes a server error or a redirect loop. | PROP |
| QF-14 | Internal links keep the current country. The Shop breadcrumb "Home" goes to `/[countryCode]`. | AG storefront conventions; CODE: it links to `/` |

### Cart currency
| ID | Criterion | Source |
| --- | --- | --- |
| QF-15 | On `/bd`, cart page and drawer amounts are in BDT, including with an empty cart and while loading. No `$` or `USD` appears. | FT 4.1; OWN; CODE: both fall back to `usd` |
| QF-16 | Amounts are neither multiplied nor divided by 100: a ৳1,450 jersey shows as 1,450. | FT 7 rule 2 |
| QF-17 | BDT uses one format on product, cart, checkout and order pages. | PROP; CODE: `BDT 1,450.00` and `৳ 1,450` are both in use |

### No false free shipping claims
| ID | Criterion | Source |
| --- | --- | --- |
| QF-18 | No page promises free shipping unless a matching backend rule exists. Check the header bar, Marquee, ValueProps, FAQ, PromoMarquee, product shipping card, cart progress bar and checkout progress bar. | OWN |
| QF-19 | Before a delivery method is chosen, the cart shows shipping as "Calculated at checkout" or similar, not "Free". | OWN; CODE: a zero shipping total shows "Free" |
| QF-20 | Delivery times shown to `bd` shoppers match the seeded options (24–48 hours, 2–4 days, same day), not "7–21 days" or "4–7 business days worldwide". | PROP; CODE: seed |

### Collection links
| ID | Criterion | Source |
| --- | --- | --- |
| QF-21 | "Shop all" under Best Sellers opens `/bd/shop?collection=best-sellers` and lists only that collection. The same applies to `new-arrivals`. | FP 1; CODE: `ShopContent` ignores `collection` |
| QF-22 | The filter survives reload and a shared link, combines with category, and can be cleared. | FT 2.1, FT 7 (URL state) |
| QF-23 | An unknown collection handle shows an empty state with a way back to all products. It does not show the whole catalogue or load forever. | PROP |

## B. Checkout with Cash on Delivery

### Entry and address
| ID | Criterion | Source |
| --- | --- | --- |
| CHK-01 | A guest can go from cart to confirmed order without creating an account. | BRD 5.4 |
| CHK-02 | The order summary shows the real cart: items, variants, quantities, subtotal, discount, delivery charge and total. No mock jerseys or prefilled person ("Rifat Ahmed") appear. | BRD 5.4; FT 5; CODE |
| CHK-03 | Opening checkout with no cart, an empty cart or an already completed cart shows an empty-cart state with a link to the shop, and no order can be placed. | FP 3.1; PROP |
| CHK-04 | A valid address saves email, shipping and billing address on the cart and opens Delivery. | FT 5.1 |
| CHK-05 | Missing name, phone, email, address, city, state/division, postcode or country shows an error beside that field, and the step does not advance. | CODE: existing schema; FP 1 |
| CHK-06 | An invalid email (`a@b`) or phone (letters, or outside 8–20 characters) is rejected with a field message. | CODE: existing schema |
| CHK-07 | A one-word full name of at least 3 characters can complete checkout. | PROP; CODE: form has one name field, Medusa has two |
| CHK-08 | Billing address equals shipping address unless the customer enters a different one. | FT 5.1; PROP for the default |
| CHK-09 | If the backend rejects the address, the message is shown and the entered values stay in the form. | PROP |
| CHK-10 | A signed-in customer sees saved addresses in checkout, the default shipping address is preselected, and another address can be used. | FT 6.3; BRD 4 |
| CHK-11 | "Save as default address" saves to the address book for signed-in customers and is not shown to guests. | CODE: existing checkbox; PROP |

### Delivery
| ID | Criterion | Source |
| --- | --- | --- |
| CHK-12 | For a `bd` address, the options and prices come from the backend: ৳80, ৳130 and ৳180, each with name and delivery time. | FT 5.2; OWN |
| CHK-13 | Selecting an option updates the delivery charge and total at once; changing it replaces the earlier charge instead of adding to it. | FT 5.2 |
| CHK-14 | Payment cannot be reached until a delivery method is saved. | FT 5.2 |
| CHK-15 | For a country with no shipping options, such as `us` or `gb`, checkout says delivery is not available there and does not allow an order. It never shows an empty list or a ৳0 charge. | OWN (`bd` only); BRD 3.3 |
| CHK-16 | The country choices match the cart's region. A mismatch gives a clear message, not a raw backend error. | CODE: hard-coded list includes Canada; PROP |
| CHK-17 | If delivery options fail to load, an error with a retry is shown, distinct from "not available in your country". | PROP; CODE: failures return `null` |

### Payment and review
| ID | Criterion | Source |
| --- | --- | --- |
| CHK-18 | Payment shows "Cash on Delivery" (not `pp_system_default` or "Manual"), and choosing it creates the payment session. | FT 5.3; OWN |
| CHK-19 | While no Stripe key exists, there is no card form, card logo or "Powered by Stripe" text in cart or checkout. | OWN; CODE |
| CHK-20 | Review shows items, address, delivery method, payment method and total before the order is placed. | BRD 5.4; FP 3.2 |
| CHK-21 | A later step cannot be opened by its header until earlier steps are complete. Editing an earlier step reopens it with its saved values. | CODE: any header opens now; PROP |
| CHK-22 | Changing the address after choosing delivery re-checks the delivery method before the order can be placed. | PROP |
| CHK-23 | Reloading checkout keeps the saved address, delivery method and payment choice. | PROP |

### Placing the order
| ID | Criterion | Source |
| --- | --- | --- |
| CHK-24 | Place Order creates one order visible in Medusa Admin with matching items, address, delivery charge and total, then opens `/[countryCode]/order/[id]/confirmed`. | FT 5.4; FP 3.3; CODE: `placeOrder` |
| CHK-25 | Double-clicking Place Order, or retrying during a slow response, creates only one order. | PROP |
| CHK-26 | If an item goes out of stock before placing, no order is created, the message says what to fix, and the cart is kept. | FT 3.1; PROP |
| CHK-27 | If placing fails for any other reason, checkout stays open with an error and a working retry. It never shows a blank page or a false success. | PROP |
| CHK-28 | After success the cart is empty in the badge, drawer and cart page, and returning to checkout does not allow the same cart to be ordered again. | FT 5.4 |
| CHK-29 | If the session expires during checkout, the customer sees a clear choice to sign in or continue as a guest, and the cart is not lost. | PROP |

### Confirmation page
| ID | Criterion | Source |
| --- | --- | --- |
| CHK-30 | The page shows the order number, items, shipping and billing address, delivery method, charges, total and a "Continue shopping" action. | FT 5.4; FP 3.3 |
| CHK-31 | Payment reads as Cash on Delivery with the amount due on delivery, never as "Paid". | BRD 5.5; PROP |
| CHK-32 | The page does not say a confirmation email or SMS was sent, and asks the customer to keep the order number. | OWN (no email service) |
| CHK-33 | It works for a guest and survives a reload. | BRD 5.5; PROP |
| CHK-34 | An unknown order ID shows "Order not found" and no order data. | PROP |
| CHK-35 | An order belonging to a registered customer is not shown to a different signed-in customer. | PROP; CODE: `GET /store/orders/:id` has no access check, so the storefront must check (see OQ-05 for guests) |

## C. Customer account

### Session
| ID | Criterion | Source |
| --- | --- | --- |
| ACC-01 | Every `/account` page redirects a visitor who is not signed in to `/[countryCode]/login`. | FT 6.1; AW 5 |
| ACC-02 | With an expired or invalid `_medusa_jwt`, opening `/account` ends on a usable login form, with no redirect loop. | AW 5.2; CODE: the layout sends to login, while `proxy.ts` sends any cookie holder back to account |
| ACC-03 | If the session expires while a form is open, saving shows a sign-in message, not a success message. | PROP |
| ACC-04 | All account pages show the signed-in customer's data; no mock name, order, address or notification badge remains on pages in this scope. | FT 6.2; CODE: `account.data.ts` |

### Orders
| ID | Criterion | Source |
| --- | --- | --- |
| ACC-05 | Order history lists the customer's own orders, newest first, with number, date, payment status, fulfilment status and total in the order's currency. | FT 6.2 |
| ACC-06 | All orders are reachable when there are more than 10. | FT 6.2 ("all previous orders"); CODE: default limit is 10 |
| ACC-07 | A customer with no orders sees an empty state with a link to the shop. | PROP |
| ACC-08 | A new order placed while signed in appears without a new login. | PROP |
| ACC-09 | Order details show the items, variants, quantities, prices, delivery charge, discount, total, addresses, payment method and current status. | FT 6.2; FP 3.4 |
| ACC-10 | The tracking number is shown when one exists; otherwise the page says it is not available yet. | FT 6.2; PROP for the empty case |
| ACC-11 | A status changed in Medusa Admin (shipped, delivered, cancelled) is shown after a page reload. | BRD 5.6; CODE: order requests use `force-cache` |
| ACC-12 | Opening another customer's order ID shows the same "Order not found" as an ID that does not exist, and no order data reaches the browser. | PROP; CODE: endpoint has no access check, and the page falls back to the first mock order |
| ACC-13 | If orders fail to load, an error with a retry is shown, not an empty history. | PROP |

### Addresses
| ID | Criterion | Source |
| --- | --- | --- |
| ACC-14 | A customer can add, edit and delete an address. Each change survives a reload and a new login. | FT 6.3; BRD 5.4 |
| ACC-15 | A customer can set a default shipping and a default billing address. At most one of each is marked. | FT 6.3; FP 3.4 |
| ACC-16 | Missing or invalid fields show an error beside the field and nothing is saved. Rules match checkout. | CODE: schemas differ on postcode; PROP |
| ACC-17 | Country is saved as a valid two-letter code (`bd`), not the text "Bangladesh". | CODE: current form default |
| ACC-18 | Deleting asks for confirmation. If it fails, the address stays and an error is shown. | PROP; CODE: `deleteCustomerAddress` hides errors |
| ACC-19 | Deleting the default address leaves the page and checkout working with no default selected. | PROP |
| ACC-20 | An address belonging to another customer cannot be read, changed or deleted. | PROP |

### Profile and password
| ID | Criterion | Source |
| --- | --- | --- |
| ACC-21 | The profile loads the customer's real name, phone and email. Saved name and phone changes survive a reload. | FP 3.4; BRD 5.6 |
| ACC-22 | Email is read-only, or its change is clearly unavailable. It never appears to save when it does not. | CODE: Medusa's customer update does not accept email |
| ACC-23 | Any field shown, including date of birth, gender and photo, is saved, or it is removed. | PROP; CODE: all are mock |
| ACC-24 | With the correct current password, the customer can set a new password. The new one works at next login and the old one does not. | FP 1, FP 3.4; AG |
| ACC-25 | A wrong current password is rejected with a clear message and the password is unchanged. | CODE: existing field; PROP |
| ACC-26 | A new password that is too short or does not match its confirmation is rejected before sending. | CODE: existing schema (length: see CON-07) |
| ACC-27 | Controls that do nothing (two-factor toggle, device sessions) are hidden or marked unavailable. | PROP |

> **ACC-24 needs backend work.** Medusa's password update route accepts only a single-use reset token and rejects a normal session token. Without an email service, the customer cannot receive that token, so a custom, authenticated backend route is needed.

## D. Discovery

### Search
| ID | Criterion | Source |
| --- | --- | --- |
| DIS-01 | Submitting "barcelona" in the header search opens `/[countryCode]/shop?q=barcelona` with matching products. | FT 2.2; BRD 5.2 |
| DIS-02 | Search is available on phones, where the header field is currently hidden. | BRD 5.9; CODE |
| DIS-03 | No match shows "No products found", a clear-search action and suggested categories. | FT 2.2 |
| DIS-04 | An empty or spaces-only search does nothing or shows all products. Special characters (`&`, `%`, `#`) do not break the page. | PROP |
| DIS-05 | The term survives reload, Back and a shared link, and combines with filters and sorting. | FT 7 (URL state) |

### Filters
| ID | Criterion | Source |
| --- | --- | --- |
| DIS-06 | Minimum and maximum price, size and "In stock only" filters update the URL without a full reload and combine with category, collection and search. | FT 2.1 |
| DIS-07 | Filter results cover the whole catalogue, not only the first 24 products loaded. | PROP; CODE: pages of 24; the Medusa product list has no price filter |
| DIS-08 | Price filtering uses the price and currency shown for the current region. | FT 2.1, FT 7.1 |
| DIS-09 | Size choices come from product data (seeded: S, M, L, XL). | FT 2.1; CODE: seed |
| DIS-10 | With size M and "In stock only" both on, a product appears only if its size M is in stock. | PROP |
| DIS-11 | Minimum above maximum, negative or non-numeric prices, including in the URL, do not break the page. | PROP |
| DIS-12 | Active filters are visible, can be cleared together, and no matches show an empty state. | PROP |
| DIS-13 | Filters are usable on a phone. | BRD 5.9; FT 8.2 |

### Stock on the product page
| ID | Criterion | Source |
| --- | --- | --- |
| DIS-14 | The selected variant shows In Stock, "Only X items left in stock" for 1–4 units, or Out of Stock. | FT 3.2; BRD 5.1 |
| DIS-15 | Changing size or edition updates the status, price and button at once. | FT 3.2 |
| DIS-16 | An out-of-stock variant shows "Sold Out" and Add to Cart is disabled. | FT 3.2 |
| DIS-17 | A variant with inventory tracking off or backorders allowed is not shown as sold out. | PROP |
| DIS-18 | Adding more than the available stock, counting units already in the cart, shows a clear message and leaves the cart unchanged. | FT 3.1; PROP |

### Region switcher
| ID | Criterion | Source |
| --- | --- | --- |
| DIS-19 | The header and footer have a switcher listing countries from the backend, with the current country and currency shown. The fixed "EN / USD" text is gone. | FT 7.1; CODE |
| DIS-20 | Switching keeps the current page, changes the URL prefix and shows prices in the new region's currency. | FT 7.1 |
| DIS-21 | A cart with items moves to the new region: its currency and totals change, and a delivery method from the old region is no longer applied. | FT 7.1; PROP for delivery |
| DIS-22 | If the cart cannot change region, for example because an item has no price there, the customer sees a message and no items are silently lost. | PROP |
| DIS-23 | A country without delivery is identified before checkout payment (see CHK-15 and OQ-01). | OWN; PROP |

## Contradictions between documents

| ID | Conflict | Used here |
| --- | --- | --- |
| CON-01 | Confirmation route: `/order/confirmed/[id]` (FT 5.4) or `/order/[id]/confirmed` (FP 3.3 and `placeOrder`). | `/order/[id]/confirmed` |
| CON-02 | Default country: `gb` or `bn` (SA), `us` (AG), `gb` (README), `dk` (`MEDUSA_SETUP.md`), `bd` (`proxy.ts`, `.env`). `bn` is Brunei. | `bd` |
| CON-03 | Launch scope: one currency (BRD 3.3) or multi-region and multi-currency (AG, FT 7). BA-AG describes European EUR/USD markets; the seed adds Bangladesh, Europe and International. | `bd` first, switcher in scope |
| CON-04 | Payment: Stripe is critical (FT 5.3) and one online method is a success measure (BRD 7), but no Stripe key exists. | COD only |
| CON-05 | Free shipping: over $80 (home), over $100 (cart), over ৳6,000 (checkout), or 3+ items (product page). SA asks for a progress tracker. No rule is seeded. | No claims |
| CON-06 | Delivery time: 7–21 days (product), 4–7 days (FAQ), 2–4 days (cart), or 24–48 hours to 4 days (seed). | Seed |
| CON-07 | Minimum password: 6 characters (AW 2C, register, reset) or 8 (Security page). | Undecided, OQ-08 |
| CON-08 | AW 2D says Resend requests a new code; the code sends a password reset. AW 5 says an expired session goes to login; it loops. | Documented behaviour |
| CON-09 | Status claims: FP 1 and SA list price and size filters as present, FT 3 lists them as missing. FT 3 lists Add to Cart as unconnected, but it is connected. | Current code |
| CON-10 | Storefront port: 3002 or 3000 (AG), or 8000 (SA, `package.json`). | 8000 |
| CON-11 | Email: editable in the profile (`common-ecoomence-plan.md` 3), but the Medusa customer update does not accept email. | Read-only (ACC-22) |

## Questions only the owner can decide

| ID | Question | Affects |
| --- | --- | --- |
| OQ-01 | Should shoppers outside Bangladesh browse only, be hidden from the switcher, or get delivery later? The seed has 30 other countries without delivery. | CHK-15, DIS-19, DIS-23 |
| OQ-02 | Should foreign visitors land on `/bd`, or on their own country when the host detects it (current behaviour)? | QF-11 |
| OQ-03 | Who enforces the Dhaka rates? Today any `bd` address can choose ৳80 or ৳180. Which areas count as inside Dhaka, and is the 1:00 PM same-day cutoff strict? | CHK-12 |
| OQ-04 | Will free shipping or "Buy 3 Get 1 Free" be offered? If so, at what threshold? | QF-18 |
| OQ-05 | May anyone holding a guest order's confirmation link see its address and phone number, or should access be limited to the same browser? | CHK-33, CHK-35 |
| OQ-06 | COD has no email or SMS confirmation. Will staff phone customers to confirm, and is there a maximum COD value or blocked area? | CHK-18, CHK-32 |
| OQ-07 | Will an email or SMS service be added before launch? Without one, customers cannot reset a forgotten password or verify email or phone. Should those pages be hidden? | QF-05 to QF-10 |
| OQ-08 | Minimum password length: 6 or 8? | ACC-26 |
| OQ-09 | Are prices VAT-inclusive? Cart and checkout say "Inclusive of VAT", but the seed defines no tax rate. | CHK-02, CHK-30 |
| OQ-10 | Are date of birth, gender and profile photo needed? | ACC-23 |
| OQ-11 | Is the 30-day return promise real, and who pays return delivery? The FAQ says returns are free in the US and EU. | Trust text |
| OQ-12 | May the product page keep "sold in last 10 hours" and "people are viewing this", which are not live figures? | Trust text |
