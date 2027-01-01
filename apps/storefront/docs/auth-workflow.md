# Storefront Authentication Workflow (Medusa v2 + Next.js App Router)

This document outlines the authentication architecture and implementation strategy for the **EzCommerce Storefront** integrating with a **Medusa v2** backend (`@medusajs/js-sdk`).

---

## 1. Overview & Architecture

Medusa v2 separates **Auth Identities** (which contain credentials or provider links) from **Customer Profiles** (which contain names, email, addresses, and order history).

```mermaid
sequenceDiagram
    participant Browser as Storefront Browser
    participant Server as Next.js Server Actions
    participant Backend as Medusa v2 Backend
    
    Browser->>Server: Form Submission (email, password)
    Server->>Backend: sdk.auth.login("customer", "emailpass", credentials)
    Backend-->>Server: returns JWT token or verification_required
    Server->>Server: verify / create customer profile if first login
    Server->>Browser: Set secure HttpOnly cookie (_medusa_jwt)
```

---

## 2. Authentication Flows

### A. Customer Registration (`/register`)
1. Customer enters first name, last name, email, phone, and password.
2. Storefront calls `signup(null, formData)` in `src/lib/data/customer.ts`.
3. Action calls `sdk.auth.register("customer", "emailpass", { email, password })`.
4. Pending customer details (`first_name`, `last_name`, `phone`) are temporarily stored in `_medusa_pending_customer` cookie.
5. Action calls `completeLogin(email, password)`:
   - If backend requires verification (`verification_required: true`), requests verification code via `sdk.auth.verification.request` and redirects user to `/[countryCode]/verify-email?email=...`.
   - If verification is not required, retrieves or creates customer profile via `sdk.store.customer.create`, sets `_medusa_jwt` cookie, transfers guest cart items, and redirects to `/[countryCode]/account`.

### B. Customer Login (`/login`)
1. Customer enters email and password.
2. Storefront calls `login(null, formData)`.
3. Calls `sdk.auth.login("customer", "emailpass", { email, password })`.
4. If valid, stores session token in `_medusa_jwt`, reconciles customer profile, transfers active cart, and redirects to `/[countryCode]/account`.
5. If verification is required, redirects to `/[countryCode]/verify-email?email=...`.

### C. Password Reset Flow (`/forgot-password`)
1. **Request Reset Token**:
   - Customer submits their email on `/[countryCode]/forgot-password`.
   - Action calls `sdk.auth.resetPassword("customer", "emailpass", { identifier: email })`.
   - Medusa emits the `auth.password_reset` event with the generated reset token.
   - The backend emails a link to `/[countryCode]/forgot-password?token=...`. Without an email server (`SMTP_HOST`), a development backend prints the link in its terminal instead.
2. **Submit New Password with Token**:
   - The link opens the new password step (min 8 characters). The page removes the token from the address bar. It works once, for 15 minutes.
   - Action calls `sdk.auth.updateProvider("customer", "emailpass", { password: newPassword }, token)`.
   - On success, customer is redirected to `/[countryCode]/login`.

### D. Google Login (`/login/google`)
Off by default. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_CALLBACK_URL` in the backend and `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true` in the storefront. Hidden inside the Capacitor native app because Google blocks sign-in in WebViews. Facebook (`/login/facebook`) works the same way with the `FACEBOOK_*` variables and `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=true`, but it only creates new accounts and never connects to an existing one.

1. `startGoogleLogin` gets Google's address from Medusa and keeps its `state` in an httpOnly cookie for 10 minutes.
2. Google sends the customer to `/login/google`. The page runs `finishGoogleLogin` from the browser, because `SameSite=Strict` cookies aren't sent with a request that comes from another site.
3. The action compares `state` with the cookie, so a prepared link can't sign someone in to another person's account. Then `sdk.auth.callback` returns a token.
4. `POST /store/customers/google` connects the login to a customer, the token is refreshed, and the guest cart is merged. The next page is always `/account` or `/checkout`.

**Two auth identities, one customer.** Medusa creates a separate auth identity for each login method, even for the same email address. A customer is whoever `app_metadata.customer_id` of the identity names. The backend route points the Google identity to the existing customer with that email address, or creates a customer. Medusa's Google provider rejects a login unless Google says the email address is verified.

A password account proves nothing about its email address until the address is verified. When it never was, connecting Google removes the password, so someone who registered with another person's address loses access. The owner can choose a new password with "Forgot Password?".

### E. Sessions after a password change
Medusa tokens stay valid until they expire. `rejectOldTokens` in the backend refuses tokens issued before the last password change or reset, for customers and staff, including Google logins of the same customer. `POST /store/customers/me/password` returns a new token, so the browser that changed the password stays signed in.

### F. Email Verification (`/verify-email`)
1. Customer enters the 6-digit verification code sent to their email address.
2. Storefront calls `confirmEmailVerification(code)`.
3. Action calls `sdk.auth.verification.confirm({ code })`.
4. Resend code triggers `resendVerificationCode(email)` which requests a fresh code.

---

## 3. Local Development Testing (Without Email Provider)

When testing locally without an active SMTP email provider (such as SendGrid or Resend):
- Medusa emits auth events (`auth.password_reset`, `auth.verification_requested`).
- The backend subscriber (`apps/backend/src/subscribers/emails.ts`) logs generated tokens and codes to the backend terminal, but never in production:
  ```
  [Email is off] Password reset for customer@example.com:
  <reset-link>

  [Email is off] Verification code for customer@example.com:
  <code_here>
  ```
- Copy and paste the token directly into the storefront UI to verify or reset passwords during development.

---

## 4. Session & Cookie Management

- **`_medusa_jwt`**: Secure `httpOnly` cookie storing the authenticated JWT token.
- **`_medusa_pending_customer`**: Temporary cookie holding customer registration details during initial signup.
- **`_medusa_cart_id`**: Active cart ID cookie transferred to the authenticated customer account upon login.
- **`retrieveCustomer()`**: Validates active session via `sdk.client.fetch("/store/customers/me")`.

---

## 5. Route Protection & Guards

1. **Proxy / Middleware (`src/proxy.ts`)**:
   - Unauthenticated access to `/[countryCode]/account/*` redirects to `/[countryCode]/login`.
   - The login and register routes redirect already signed-in users themselves, because `src/proxy.ts` cannot validate tokens.
2. **Server-side Layout Guard (`src/app/[countryCode]/(main)/account/layout.tsx`)**:
   - Fetches current customer with `retrieveCustomer()`.
   - Redirects to login if session token is invalid or expired.
