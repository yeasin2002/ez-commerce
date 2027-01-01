import {
  createCustomer,
  expect,
  getCookie,
  logIn,
  signIn,
  test,
} from "./helpers";

test("the login pages have no dead social buttons", async ({ page }) => {
  for (const path of ["/bd/login", "/bd/register"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Facebook" })).toHaveCount(
      process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED === "true" ? 1 : 0,
    );
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(
      process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED === "true" ? 1 : 0,
    );
  }
});

test("the phone app, where Google refuses to work, has no Google button", async ({
  page,
}) => {
  test.skip(process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED !== "true");
  // Capacitor recognizes its Android app by this object
  await page.addInitScript(() => {
    Object.assign(window, { androidBridge: { postMessage: () => {} } });
  });
  for (const path of ["/bd/login", "/bd/register"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  }
});

test("a Google answer that this browser didn't ask for is refused @phone", async ({
  page,
}) => {
  await page.goto("/login/google?code=4/stolen&state=made-up");
  await expect(
    page.getByRole("heading", { name: "Google sign-in didn't work" }),
  ).toBeVisible();
  expect(await getCookie(page, "_medusa_jwt")).toBeFalsy();
  await page.getByRole("link", { name: "Back to login" }).click();
  await page.waitForURL("/bd/login");
});

test("a password change signs out other browsers only", async ({
  page,
  browser,
}) => {
  const customer = await createCustomer();
  await signIn(page, customer.token);
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto("/bd/login");
  await logIn(otherPage, customer.email, customer.password);
  await otherPage.waitForURL("/bd/account");
  // Token times are whole seconds
  await page.waitForTimeout(1100);

  await page.goto("/bd/account/security");
  await page.getByLabel("Current Password").fill(customer.password);
  await page.getByLabel("New Password", { exact: true }).fill("NewPassword2");
  await page.getByLabel("Confirm New Password").fill("NewPassword2");
  await page.getByRole("button", { name: "Update Password" }).click();
  await expect(
    page.getByText("Your password has been changed."),
  ).toBeVisible();

  await page.goto("/bd/account");
  await expect(page).toHaveURL("/bd/account");
  await otherPage.goto("/bd/account");
  await otherPage.waitForURL("/bd/login");
  await other.close();
});

test("every page sends the security headers", async ({ request }) => {
  const headers = (await request.get("/bd/login")).headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  const reset = (await request.get("/bd/forgot-password")).headers();
  expect(reset["referrer-policy"]).toBe("strict-origin");
});
