import {
  addToCart,
  addToCartButton,
  cartButton,
  createCart,
  createCustomer,
  getCookie,
  logIn,
  logInApi,
  openProduct,
  signIn,
  uniqueEmail,
  setCart,
  expect,
  test,
} from "./helpers";

test("sign up, log out and log in again (QF-01, ACC-04, 07) @phone", async ({
  page,
  isMobile,
}) => {
  const email = uniqueEmail();
  await page.goto("/bd/register");
  await page.getByPlaceholder("First name").fill("Nadia");
  await page.getByPlaceholder("Last name").fill("Islam");
  await page.getByPlaceholder("Email address").fill(email);
  await page.getByPlaceholder("Phone number").fill("01911000333");
  await page.getByPlaceholder(/^Password/).fill("Password1");
  await page.getByRole("button", { name: "Register" }).click();
  await page.waitForURL("/bd/account");
  await expect(
    page.getByRole("heading", { name: "Welcome back, Nadia Islam!" }),
  ).toBeVisible();
  await expect(
    page.getByText("You haven't placed any orders yet."),
  ).toBeVisible();

  if (isMobile) {
    await page
      .getByText("Account Menu")
      .locator("xpath=ancestor::div[.//button][1]")
      .getByRole("button")
      .click();
  }
  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("/bd/login");
  expect(await getCookie(page, "_medusa_jwt")).toBeFalsy();

  await logIn(page, email, "Password1");
  await page.waitForURL("/bd/account");
  await expect(page.getByText("Nadia Islam").first()).toBeVisible();
});

test("the register form rejects bad input and a used email (auth)", async ({
  page,
}) => {
  const customer = await createCustomer();
  await page.goto("/bd/register");
  await page.getByRole("button", { name: "Register" }).click();
  for (const message of [
    "First name is required",
    "Last name is required",
    "Email is required",
    "Phone number is required",
    "Password must be at least 6 characters long",
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
  await page.getByPlaceholder("First name").fill("Copy");
  await page.getByPlaceholder("Last name").fill("Cat");
  await page.getByPlaceholder("Email address").fill(customer.email);
  await page.getByPlaceholder("Phone number").fill("01911000333");
  await page.getByPlaceholder(/^Password/).fill("OtherPassword1");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  expect(await getCookie(page, "_medusa_jwt")).toBeFalsy();
});

test("logout clears the session, the cart and the Back button (QF-01, 02, 03)", async ({
  page,
}) => {
  const customer = await createCustomer();
  await setCart(page, await createCart());
  await page.goto("/bd/login");
  await logIn(page, customer.email, customer.password);
  await page.waitForURL("/bd/account");
  await expect(cartButton(page)).toHaveText("1");
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page.getByLabel("Email Address")).toHaveValue(customer.email);

  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("/bd/login");
  expect(await getCookie(page, "_medusa_jwt")).toBeFalsy();
  expect(await getCookie(page, "_medusa_cart_id")).toBeFalsy();

  await page.goBack();
  await expect(page.getByPlaceholder("Password")).toBeVisible();
  await expect(page.getByText("Karim Hossain")).toHaveCount(0);
  await expect(page).toHaveURL("/bd/login");
  await page.goto("/bd/account/profile");
  await expect(page).toHaveURL("/bd/login");

  await page.goto("/bd/shop");
  await expect(cartButton(page)).toHaveText("");
});

test("the cart badge is empty after logout without a reload (QF-03)", async ({
  page,
}) => {
  const customer = await createCustomer();
  await signIn(page, customer.token);
  await setCart(page, await createCart({ token: customer.token }));
  await page.goto("/bd/account");
  await expect(cartButton(page)).toHaveText("1");
  // Survives client-side navigation, but not a page load.
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("/bd/login");
  await logIn(page, customer.email, customer.password);
  await page.waitForURL("/bd/account");
  await expect(cartButton(page)).toHaveText("");
  expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
});

test("a wrong password or unknown email is refused", async ({ page }) => {
  const customer = await createCustomer();
  await page.goto("/bd/login");
  await logIn(page, customer.email, "WrongPassword1");
  const error = page.getByText("Invalid email or password");
  await expect(error).toBeVisible();
  await logIn(page, uniqueEmail(), "WrongPassword1");
  await expect(error).toBeVisible();
  await expect(page).toHaveURL("/bd/login");
  expect(await getCookie(page, "_medusa_jwt")).toBeFalsy();
});

test("an account page sends a visitor to login (ACC-01)", async ({ page }) => {
  for (const path of [
    "",
    "/orders",
    "/orders/details/order_1",
    "/addresses",
    "/profile",
    "/security",
  ]) {
    await page.goto(`/bd/account${path}`);
    await expect(page).toHaveURL("/bd/login");
  }
});

test("an invalid token ends on a login form that works (ACC-02)", async ({
  page,
}) => {
  const customer = await createCustomer();
  await signIn(page, "not.a.token");
  await page.goto("/bd/account");
  await expect(page).toHaveURL("/bd/login");
  await logIn(page, customer.email, customer.password);
  await page.waitForURL("/bd/account");
  await expect(page.getByText(/Welcome back, Karim Hossain/)).toBeVisible();
});

test("a visitor with an expired token can still shop (ACC-02)", async ({
  page,
}) => {
  await signIn(page, "not.a.token");
  await openProduct(page);
  await expect(addToCartButton(page)).toBeEnabled();
  await addToCart(page);
  await expect(cartButton(page)).toHaveText("1");
});

test("a signed-in customer skips the login page", async ({ page }) => {
  const customer = await createCustomer();
  await signIn(page, await logInApi(customer.email, customer.password));
  await page.goto("/bd/login");
  await expect(page).toHaveURL("/bd/account");
});

test("phone and email codes are only accepted by the backend (QF-05, 06, 08, 10)", async ({
  page,
}) => {
  await page.goto("/bd/verify-phone?phone=01711000111");
  for (const code of ["0000", "123456"]) {
    await page.getByPlaceholder("Verification code").fill(code);
    await page.getByRole("button", { name: "Verify Phone" }).click();
    await expect(page.getByText("Invalid verification code")).toBeVisible();
    await expect(page.getByText("Verified!")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Resend Code?" }).click();
  await expect(
    page.getByText("Sending codes by phone isn't available yet."),
  ).toBeVisible();

  await page.goto("/bd/verify-email?email=nobody@example.com");
  await page.getByRole("button", { name: "Resend Code?" }).click();
  await expect(
    page.getByText("Please sign in again to request a new code."),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign In" })).toBeVisible();
  await expect(page.getByText(/terminal/i)).toHaveCount(0);
});

test("the email verification page doesn't claim an email was sent (QF-10)", async ({
  page,
}) => {
  await page.goto("/bd/verify-email?email=nobody@example.com");
  await expect(
    page.getByRole("heading", { name: "Verify email" }),
  ).toBeVisible();
  await expect(page.getByText(/code (we )?sent to/i)).toHaveCount(0);
  await page.goto("/bd/verify-email");
  await expect(
    page.getByRole("heading", { name: "Verify email" }),
  ).toBeVisible();
  await expect(page.getByText(/code (we )?sent to/i)).toHaveCount(0);
});

test("the forgot password page doesn't claim an email was sent (QF-10)", async ({
  page,
}) => {
  await page.goto("/bd/forgot-password");
  await page.getByPlaceholder("Email address").fill(uniqueEmail());
  await page.getByRole("button", { name: "Send Reset Link" }).click();
  await expect(
    page.getByRole("button", { name: "Enter Reset Token" }),
  ).toBeVisible();
  await expect(page.getByText(/terminal|check your email/i)).toHaveCount(0);
});

test("a login sent before the page is ready keeps the password out of the URL (security)", async ({
  browser,
}) => {
  // Without JavaScript the form behaves as it does until React has loaded.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/bd/login");
  await page.getByPlaceholder("Email address").fill("someone@example.com");
  await page.getByPlaceholder("Password").fill("SecretPassword1");
  const submit = page.getByRole("button", { name: "Log In" });
  // A button that is disabled until the page is ready is fine as well.
  if (await submit.isEnabled()) await submit.click();
  await expect(page.getByPlaceholder("Password")).toBeVisible();
  expect(page.url()).not.toContain("SecretPassword1");
  await context.close();
});
