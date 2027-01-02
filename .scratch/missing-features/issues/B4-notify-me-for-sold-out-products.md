# B4: Notify me for sold-out products

Status: done
Group: 4
Blocked by: None

**What to build:** A shopper leaves an email for a sold-out option and gets one email when it is back.

- [x] Only for an option that is really sold out
- [x] Asking twice doesn't create two requests, and the answer doesn't reveal who already asked
- [x] Each request gets one email at most, also after a retry
- [x] Limited against abuse like the other public forms
- [x] A `NotifyMe` component with the prop `variantId`, ready to be placed in the product page
