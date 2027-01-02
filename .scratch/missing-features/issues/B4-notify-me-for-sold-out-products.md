# B4: Notify me for sold-out products

Status: ready-for-agent
Group: 4
Blocked by: None

**What to build:** A shopper leaves an email for a sold-out option and gets one email when it is back.

- [ ] Only for an option that is really sold out
- [ ] Asking twice doesn't create two requests, and the answer doesn't reveal who already asked
- [ ] Each request gets one email at most, also after a retry
- [ ] Limited against abuse like the other public forms
- [ ] A `NotifyMe` component with the prop `variantId`, ready to be placed in the product page
