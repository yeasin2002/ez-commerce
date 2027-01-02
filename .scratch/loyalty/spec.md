# B16: Loyalty points and referrals

Status: claimed

## Rules

- Off until staff switch it on in the admin. Orders from before that moment earn nothing.
- Points are earned on the price of products after discounts, without delivery, when the order is **delivered**. A return takes them back, and so does a cancellation. Only for accounts, only for orders in BDT.
- A customer swaps points for a **voucher**: a personal promo code for a fixed amount that works once. The normal promo code system applies it, so prices and payments don't change. A cancelled order gives the points back.
- Referral: a friend opens an account with someone's link. When the friend's first order of a minimum amount is delivered, **both** get points. A phone number that was used in someone else's earlier order doesn't count as a new customer.
- Points are a list of entries that are only added to, never changed. The balance is their sum.

## API (the contract between backend and storefront)

```ts
type Program = {
  is_enabled: boolean;
  currency_code: string;        // "bdt"
  spend_per_point: number;      // 100 = one point for each ৳100
  point_value: number;          // 1 = one point is worth ৳1
  min_redeem_points: number;
  referral_points: number;      // for each of the two people. 0 = referrals are off
  referral_min_order: number;
};
type Loyalty = {
  program: Program;
  balance: number;              // can be negative after a return
  entries: {                    // newest first, at most 50
    id: string;
    type: "earned" | "redeemed" | "voucher_returned" | "referral" | "adjusted";
    points: number;             // negative when points went away
    created_at: string;
    order_display_id: number | null;
    note: string | null;
  }[];
  vouchers: { code: string; amount: number; currency_code: string }[]; // not used yet
  referral: { code: string; friends: number; rewarded: number };
  can_add_referral: boolean;    // nobody invited them yet and they have no delivered order
};
```

| Route | Body | Answer |
|---|---|---|
| `GET /store/loyalty` | | `{ program: Program }`, for everyone |
| `GET /store/customers/me/loyalty` | | `Loyalty` |
| `POST /store/customers/me/loyalty/vouchers` | `{ points: number }` whole number | `{ voucher: { code, amount, currency_code } }`, or 400 with a readable message |
| `POST /store/customers/me/loyalty/referral` | `{ code: string }` | `{ success: true }`, or 400 with a readable message, 429 after many tries |
| `GET, POST /admin/loyalty` | Program without `currency_code` | `{ program }` |
| `GET, POST /admin/customers/:id/loyalty` | `{ points, note }` to correct a balance | `{ balance, entries }` |
