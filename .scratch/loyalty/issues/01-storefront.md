# 01: Rewards in the shop

Status: done
Blocked by: None. The backend is built at the same time, from the contract in spec.md.

**What to build:** customers see and use their points, and invite friends.

- [x] Account page `/account/rewards`, with a link in the account menu: balance and its worth, how earning works, swap points for a voucher, unused vouchers with a copy button, history, and the invite link with copy and share
- [x] The page and every other part are hidden, or say plainly that rewards are off, when `is_enabled` is false. Unused vouchers stay visible
- [x] Cart: a signed-in customer can swap points and apply the voucher in one press, or apply an unused voucher. Other promo codes in the cart stay. Shows about how many points the order earns
- [x] An invite link `/[countryCode]/register?ref=CODE` is remembered in the browser through email, Google and Facebook sign-up, and is sent once after the first sign-in. A failed code doesn't disturb the customer. The rewards page also has a field for a code when `can_add_referral` is true
- [x] The register page says what the friend gets when a valid-looking code is in the link
