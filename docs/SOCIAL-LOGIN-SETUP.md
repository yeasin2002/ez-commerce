# Set up Google and Facebook login

The **Google** and **Facebook** buttons are on the login and sign-up pages. They can't sign anyone in until you add your own keys. You can set up one without the other.

> **Keep the secrets private.** Put them only in the `.env` files, which git ignores. Never put them in a `.env.template` file, in chat or on GitHub.

Google and Facebook sometimes rename or move their menus, so yours may look a little different.

## 1. Google keys

1. Open [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and create a project, or choose one.
2. Set up the **OAuth consent screen**: choose **External**, then enter your store name and support email.
3. While the app is in **Testing**, add your own Google address under **Test users**.
4. Go to **Credentials → Create credentials → OAuth client ID** and choose **Web application**.
5. Under **Authorized redirect URIs**, add exactly:
   ```
   http://localhost:8000/login/google
   ```
6. Copy the client ID and client secret into `apps/backend/.env`:
   ```
   GOOGLE_CLIENT_ID=your-id
   GOOGLE_CLIENT_SECRET=your-secret
   GOOGLE_CALLBACK_URL=http://localhost:8000/login/google
   ```

## 2. Facebook keys

1. Open [Meta for Developers](https://developers.facebook.com/apps) and create an app with **Facebook Login**.
2. In the app's permissions, make sure `email` and `public_profile` are allowed.
3. Copy the **App ID** and **App secret** from **App settings → Basic** into `apps/backend/.env`:
   ```
   FACEBOOK_CLIENT_ID=your-app-id
   FACEBOOK_CLIENT_SECRET=your-app-secret
   FACEBOOK_CALLBACK_URL=http://localhost:8000/login/facebook
   ```
4. If Facebook refuses the address, add it under **Facebook Login → Settings → Valid OAuth Redirect URIs**.

## 3. Try it on your computer

1. Stop `pnpm dev` and start it again. New keys only work after a restart.
2. Open `http://localhost:8000/bd/login` and try each button.
3. Check that you end up on your account page, then log out and try once more.

`pnpm dev` always shows both buttons, even without keys.

## 4. Turn it on in the live store

1. Add the live redirect addresses. Use your own domain, with `https://`:
   - Google, under **Authorized redirect URIs**: `https://your-store.com/login/google`
   - Facebook, under **Valid OAuth Redirect URIs**: `https://your-store.com/login/facebook`
2. Publish both apps, otherwise only you and your test users can sign in:
   - Google: on the consent screen, publish the app.
   - Facebook: add your privacy policy address (`https://your-store.com/bd/privacy-policy`) and switch the app to **Live**. Facebook may ask for more details first.
3. Add the keys to the server's `deploy/.env`, and switch on the buttons you want:
   ```
   GOOGLE_CLIENT_ID=your-id
   GOOGLE_CLIENT_SECRET=your-secret
   NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true

   FACEBOOK_CLIENT_ID=your-app-id
   FACEBOOK_CLIENT_SECRET=your-app-secret
   NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=true
   ```
   The callback addresses are filled in from `STORE_DOMAIN`.
4. Build the storefront again, because it reads the `NEXT_PUBLIC_` settings only while it is being built. See [deploy/README.md](../deploy/README.md).

If you don't use the Docker setup, set the `GOOGLE_*` and `FACEBOOK_*` values, including the two callback addresses, in the backend. Set the `NEXT_PUBLIC_` values in the storefront.

## If something goes wrong

| What you see | What to check |
| --- | --- |
| "Google sign-in isn't available right now" (or Facebook) | The keys are missing, or the backend wasn't restarted. |
| `redirect_uri_mismatch` from Google, or "URL blocked" from Facebook | The address in your `.env` and the one in the Google or Facebook app must be exactly the same, including `http` or `https` and no extra `/` at the end. |
| Only you can sign in | The app is still in testing or development mode. Publish it. |
| "Facebook didn't share your email address" | The customer didn't allow it, or their Facebook account has no email. They can try again or sign up with their email. |
| "You already have an account with this email address" | The customer already has an account. They should log in the way they did before. |
| "Google sign-in didn't work" (or Facebook) | It was cancelled, took more than 10 minutes, or the secret is wrong. For a wrong secret, look at the backend's terminal. |
| No buttons in the live store | `NEXT_PUBLIC_..._LOGIN_ENABLED` isn't `true`, or the storefront wasn't built again. |
| No buttons in the phone app | This is on purpose. Google and Facebook don't allow sign-in inside an app's web view. |

## Good to know

- **Google and an existing account:** Google confirms who owns the email address, so the store connects it to that customer's existing account. If nobody had ever confirmed the account's email, its old password, saved addresses and phone number are removed. Orders stay.
- **Facebook and an existing account:** Facebook doesn't clearly promise that an address was confirmed, so a Facebook login can only create a new account.
- **Not tested yet:** neither login has been tried with real Google or Facebook keys. Try both before you open the store.

For the code behind this, see section 2 of [FEATURES.md](FEATURES.md).
