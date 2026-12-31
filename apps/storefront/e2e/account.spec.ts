import type { Page } from "@playwright/test";
import {
  api,
  createCart,
  createCustomer,
  createOrder,
  DHAKA,
  logIn,
  logInApi,
  saveAddress,
  signIn,
  SYLHET,
  setCart,
  type Customer,
  expect,
  test,
} from "./helpers";

let customer: Customer;

test.beforeEach(async ({ page }) => {
  customer = await createCustomer();
  await signIn(page, customer.token);
});

const listAddresses = async () =>
  (
    await api("/store/customers/me/addresses?limit=100", {
      token: customer.token,
    })
  ).addresses;

const openAddresses = async (page: Page) => {
  await page.goto("/bd/account/addresses");
  await expect(page.getByRole("heading", { name: "Addresses" })).toBeVisible();
};

const fillForm = async (page: Page, address: typeof DHAKA) => {
  await page.getByLabel("Full Name").fill(address.fullName);
  await page.getByLabel("Phone Number").fill(address.phone);
  await page.getByLabel("Address Line 1").fill(address.address1);
  await page.getByLabel("City").fill(address.city);
  await page.getByLabel("District").selectOption({ label: address.district });
  await page.getByLabel("Postal Code").fill(address.postcode);
};

const save = (page: Page) =>
  page.getByRole("button", { name: "Save Address" }).click();

/** The saved address that contains the text. */
const card = (page: Page, text: string) =>
  page
    .getByText(text)
    .locator("xpath=ancestor::div[.//button[contains(., 'Edit')]][1]");

test.describe("addresses", () => {
  test("add, edit and delete survive a reload (ACC-14, 17, 18) @phone", async ({
    page,
  }) => {
    await openAddresses(page);
    await page.getByRole("button", { name: "Add New Address" }).click();
    await fillForm(page, DHAKA);
    await save(page);
    await expect(page.getByText(DHAKA.address1)).toBeVisible();
    expect(await listAddresses()).toMatchObject([
      { country_code: "bd", province: "BD-13" },
    ]);
    await page.reload();

    await card(page, DHAKA.address1)
      .getByRole("button", { name: "Edit" })
      .click();
    await expect(page.getByLabel("Full Name")).toHaveValue(DHAKA.fullName);
    await expect(page.getByLabel("District")).toHaveValue("BD-13");
    await fillForm(page, SYLHET);
    await save(page);
    await expect(page.getByText(SYLHET.address1)).toBeVisible();
    await page.reload();
    await expect(page.getByText(SYLHET.address1)).toBeVisible();
    await expect(page.getByText(DHAKA.address1)).toHaveCount(0);

    await card(page, SYLHET.address1)
      .getByRole("button", { name: "Delete" })
      .click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText(SYLHET.address1)).toBeVisible();
    await card(page, SYLHET.address1)
      .getByRole("button", { name: "Delete" })
      .click();
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(SYLHET.address1)).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Make checking out faster")).toBeVisible();
    await expect(page.getByText(SYLHET.address1)).toHaveCount(0);
    expect(await listAddresses()).toHaveLength(0);
  });

  test("only one default of each kind, and deleting it is safe (ACC-15, 19)", async ({
    page,
  }) => {
    await saveAddress(customer, {
      is_default_shipping: true,
      is_default_billing: true,
    });
    await openAddresses(page);
    await page.getByRole("button", { name: "Add New Address" }).click();
    await fillForm(page, SYLHET);
    await page.getByText("Set as default shipping address").click();
    await page.getByText("Set as default billing address").click();
    await save(page);

    const sylhet = card(page, SYLHET.address1);
    await expect(sylhet.getByText("Default Shipping")).toBeVisible();
    await expect(sylhet.getByText("Default Billing")).toBeVisible();
    await expect(page.getByText("Default Shipping")).toHaveCount(1);
    await expect(page.getByText("Default Billing")).toHaveCount(1);

    await sylhet.getByRole("button", { name: "Delete" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByText(SYLHET.address1)).toHaveCount(0);
    await expect(page.getByText("Default Shipping")).toHaveCount(0);

    await setCart(page, await createCart({ token: customer.token }));
    await page.goto("/bd/checkout");
    await expect(
      page.getByRole("button", { name: /Rahim Uddin/ }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByLabel("Address Line 1")).toHaveValue("");
  });

  test("invalid fields show errors and save nothing (ACC-16)", async ({
    page,
  }) => {
    await openAddresses(page);
    await page.getByRole("button", { name: "Add New Address" }).click();
    await save(page);
    for (const message of [
      "Full name is required",
      "Phone number is required",
      "Address is required",
      "City is required",
      "Please select a district",
      "Postcode is required",
    ]) {
      await expect(page.getByText(message)).toBeVisible();
    }
    await fillForm(page, { ...DHAKA, phone: "call me", postcode: "12" });
    await save(page);
    await expect(
      page.getByText("Please enter a valid phone number"),
    ).toBeVisible();
    await expect(
      page.getByText("Postcode must be at least 4 characters"),
    ).toBeVisible();
    expect(await listAddresses()).toHaveLength(0);
  });

  test("saving with an expired session asks to sign in (ACC-03, 18)", async ({
    page,
  }) => {
    await saveAddress(customer);
    await openAddresses(page);
    await signIn(page, "not.a.token");
    await card(page, DHAKA.address1)
      .getByRole("button", { name: "Delete" })
      .click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Delete" }).click();
    const message = "Your session has expired. Please sign in again.";
    await expect(dialog.getByText(message)).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText(DHAKA.address1)).toBeVisible();

    await card(page, DHAKA.address1)
      .getByRole("button", { name: "Edit" })
      .click();
    await fillForm(page, SYLHET);
    await save(page);
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByLabel("Address Line 1")).toHaveValue(
      SYLHET.address1,
    );
    expect(await listAddresses()).toMatchObject([
      { address_1: DHAKA.address1 },
    ]);
  });

  test("another customer's address is out of reach (ACC-20)", async () => {
    await saveAddress(customer);
    const [{ id }] = await listAddresses();
    const other = await createCustomer();
    const route = `/store/customers/me/addresses/${id}`;
    await expect(api(route, { token: other.token })).rejects.toThrow(/404/);
    await expect(
      api(route, { token: other.token, body: { city: "Hacked" } }),
    ).rejects.toThrow(/40[0-9]/);
    expect(await listAddresses()).toMatchObject([{ city: DHAKA.city }]);
  });
});

test("name and phone are saved, the email is read-only (ACC-21, 22, 23) @phone", async ({
  page,
}) => {
  await page.goto("/bd/account/profile");
  await expect(page.getByLabel("Full Name")).toHaveValue("Karim Hossain");
  await expect(page.getByLabel("Phone Number")).toHaveValue("01811000222");
  await expect(page.getByLabel("Email Address")).toHaveValue(customer.email);
  await expect(page.getByLabel("Email Address")).not.toBeEditable();
  await expect(page.getByText(/gender|date of birth|photo/i)).toHaveCount(0);

  await page.getByLabel("Phone Number").fill("12");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(
    page.getByText("Please enter a valid phone number"),
  ).toBeVisible();

  await page.getByLabel("Full Name").fill("Karim Ahmed Chowdhury");
  await page.getByLabel("Phone Number").fill("+880 1811-000999");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Your profile has been saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Full Name")).toHaveValue(
    "Karim Ahmed Chowdhury",
  );
  await expect(page.getByLabel("Phone Number")).toHaveValue("+880 1811-000999");
  await page.goto("/bd/account");
  await expect(
    page.getByText("Welcome back, Karim Ahmed Chowdhury!"),
  ).toBeVisible();
});

test("saving the profile with an expired session asks to sign in (ACC-03)", async ({
  page,
}) => {
  await page.goto("/bd/account/profile");
  await signIn(page, "not.a.token");
  await page.getByLabel("Full Name").fill("Somebody Else");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(
    page.getByText("Your session has expired. Please sign in again."),
  ).toBeVisible();
  await expect(page.getByText("Your profile has been saved.")).toHaveCount(0);
});

test("the password can be changed with the current one only (ACC-24-27)", async ({
  page,
}) => {
  const newPassword = "NewPassword2";
  await page.goto("/bd/account/security");
  await expect(
    page.getByText(/two-factor|(login|manage) devices/i),
  ).toHaveCount(0);
  const submit = async (current: string, next: string, confirm = next) => {
    await page.getByLabel("Current Password").fill(current);
    await page.getByLabel("New Password", { exact: true }).fill(next);
    await page.getByLabel("Confirm New Password").fill(confirm);
    await page.getByRole("button", { name: "Update Password" }).click();
  };
  const success = page.getByText("Your password has been changed.");

  await submit(customer.password, "short");
  await expect(
    page.getByText("New password must be at least 8 characters"),
  ).toBeVisible();
  await submit(customer.password, newPassword, "Different2");
  await expect(page.getByText("Passwords do not match")).toBeVisible();
  await submit("WrongPassword1", newPassword);
  await expect(
    page.getByRole("alert").filter({ hasText: /password/i }),
  ).toBeVisible();
  await expect(success).toHaveCount(0);
  await logInApi(customer.email, customer.password);

  await submit(customer.password, newPassword);
  await expect(success).toBeVisible();

  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("/bd/login");
  await logIn(page, customer.email, customer.password);
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await logIn(page, customer.email, newPassword);
  await page.waitForURL("/bd/account");
});

test("order history has pages and is newest first (ACC-05, 06)", async ({
  page,
}) => {
  const orders: { display_id: number }[] = [];
  for (let i = 0; i < 11; i++) {
    orders.push(await createOrder(customer.email, { token: customer.token }));
  }
  const numbers = orders.map((order) => `#${order.display_id}`).reverse();

  await page.goto("/bd/account/orders");
  await expect(page.getByText(/^#\d+$/)).toHaveText(numbers.slice(0, 10));
  await expect(page.getByText("BDT 1,030.00")).toHaveCount(10);
  await page.getByRole("link", { name: "Older orders" }).click();
  await expect(page.getByText(/^#\d+$/)).toHaveText(numbers.slice(10));
  await expect(page.getByRole("link", { name: "Older orders" })).toHaveCount(0);
  await page.getByRole("link", { name: "Newer orders" }).click();
  await expect(page.getByText(/^#\d+$/)).toHaveText(numbers.slice(0, 10));

  await page.goto("/bd/account");
  await expect(
    page.getByText("Total Orders").locator("xpath=following-sibling::span"),
  ).toHaveText("11");
});

test("a customer without orders sees a link to the shop (ACC-07)", async ({
  page,
}) => {
  await page.goto("/bd/account/orders");
  await expect(
    page.getByText("You haven't placed any orders yet"),
  ).toBeVisible();
  await page.getByRole("link", { name: "Start shopping" }).click();
  await page.waitForURL("/bd/shop");
});
