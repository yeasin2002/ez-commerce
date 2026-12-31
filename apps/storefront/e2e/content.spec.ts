import { expect, test, uniqueEmail } from "./helpers";

const SOCIAL = ["Facebook", "Instagram", "Twitter", "Youtube"];
const BARE_PROFILE =
  /^https:\/\/(www\.)?(facebook|instagram|twitter|youtube)\.com\/?$/;

const fillForm = async (page: import("@playwright/test").Page) => {
  await page.goto("/bd/contact");
  await page.getByLabel("Your Name").fill("Rahim Uddin");
  await page.getByLabel("Your Email").fill(uniqueEmail());
  await page.getByLabel("Your Message").fill("Where is my order?");
  await page.getByRole("checkbox").check();
};

test("the homepage content comes with the page, without extra requests", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/store/store-content"))
      requests.push(request.url());
  });
  const response = await page.goto("/bd");
  const html = await response!.text();
  const heading = await page
    .getByRole("heading", { level: 1 })
    .evaluate((h1) => h1.firstChild!.textContent!);
  expect(html).toContain(heading);
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([]);
});

test("no social link points to a site without a profile", async ({ page }) => {
  await page.goto("/bd");
  const links = page.locator("a[href^='https://']");
  const hrefs = await links.evaluateAll((all) =>
    all.map((a) => (a as HTMLAnchorElement).href),
  );
  expect(hrefs.filter((href) => BARE_PROFILE.test(href))).toEqual([]);
  for (const name of SOCIAL) {
    const icon = page
      .getByRole("contentinfo")
      .getByRole("link", { name, exact: true });
    if (await icon.count()) {
      await expect(icon).toHaveAttribute("href", /^https:\/\/[^/]+\/.+/);
    }
  }
});

test("the contact form sends the message @phone", async ({ page }) => {
  await fillForm(page);
  const sent = page.waitForResponse(/\/store\/contact$/);
  await page.getByRole("button", { name: "Send" }).click();
  expect((await sent).status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Message sent" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Send Another Message" }).click();
  await expect(page.getByLabel("Your Message")).toHaveValue("");
});

test("a failed message keeps the text and shows an error", async ({ page }) => {
  await page.route(/\/store\/contact$/, (route) => route.abort());
  await fillForm(page);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "could not be sent",
  );
  await expect(page.getByLabel("Your Message")).toHaveValue(
    "Where is my order?",
  );
});

test("the contact form checks its fields and hides the bot field", async ({
  page,
}) => {
  await page.goto("/bd/contact");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(
    page.getByText("Name must be at least 2 characters long"),
  ).toBeVisible();
  await expect(
    page.getByText("You must agree to the Privacy Policy"),
  ).toBeVisible();
  await expect(page.locator("#website")).not.toBeInViewport();
  await expect(page.locator("#website")).toHaveAttribute("tabindex", "-1");
});
