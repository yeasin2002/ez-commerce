import type { MedusaContainer, NotificationContent } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createHash } from "crypto";
import { STORE_CONTENT_MODULE } from "../modules/store_content";
import type StoreContentModuleService from "../modules/store_content/service";
import { CART_REMINDER_MODULE } from "../modules/cart_reminder";
import type CartReminderModuleService from "../modules/cart_reminder/service";
import { NEWSLETTER_MODULE } from "../modules/newsletter";
import type NewsletterModuleService from "../modules/newsletter/service";
import { STOCK_ALERT_MODULE } from "../modules/stock_alert";
import type StockAlertModuleService from "../modules/stock_alert/service";
import { getAbandonedCartEmail } from "../utils/abandoned-carts";
import { getPersonalisation } from "../utils/personalisation";
import { EmailBody, renderEmail } from "./layout";
import { sealToken } from "./link-token";
import {
  oneClickUnsubscribeLink,
  orderLink,
  passwordResetLink,
  productLink,
  restoreCartLink,
  unsubscribeLink,
} from "./links";

export type EventData = Record<string, unknown>;

type Message = {
  /** Unique within the event */
  template: string;
  to: string | null | undefined;
  replyTo?: string;
  /** Lets mail apps show their own unsubscribe button */
  oneClickUnsubscribe?: string;
  content: NotificationContent;
};

type EventEmails = {
  /** What the event is about. An event is emailed once per id. */
  id: string;
  messages: Message[];
};

const COD_PROVIDER = "pp_system_default";

const getSupportEmail = async (container: MedusaContainer) => {
  const [details] = await container
    .resolve<StoreContentModuleService>(STORE_CONTENT_MODULE)
    .listStoreContents({ key: "store_details" });
  return (details?.value?.support_email as string | undefined) || undefined;
};

const toCustomer = (
  template: string,
  to: Message["to"],
  supportEmail: string | undefined,
  body: EmailBody
): Message => ({
  template,
  to,
  replyTo: supportEmail,
  content: renderEmail({ ...body, supportEmail }),
});

const toStore = (
  template: string,
  supportEmail: string | undefined,
  replyTo: string | undefined,
  body: EmailBody
): Message => ({
  template,
  to: supportEmail ?? process.env.STORE_NOTIFICATION_EMAIL,
  replyTo,
  content: renderEmail(body),
});

const loadOrder = async (container: MedusaContainer, id: string) => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph(
    {
      entity: "order",
      fields: [
        "id",
        "display_id",
        "email",
        "currency_code",
        "total",
        "item_subtotal",
        "shipping_subtotal",
        "discount_subtotal",
        "tax_total",
        "items.*",
        "shipping_address.*",
        "shipping_methods.name",
        "customer.has_account",
        "payment_collections.payments.provider_id",
      ],
      filters: { id },
    },
    { throwIfKeyNotFound: true }
  );
  return data[0];
};

type Order = Awaited<ReturnType<typeof loadOrder>>;

const itemRow = (
  item:
    | {
        product_title?: string | null;
        title?: string | null;
        variant_title?: string | null;
        metadata?: Record<string, unknown> | null;
      }
    | null
    | undefined,
  quantity: unknown,
  amount?: string
) => {
  const text = getPersonalisation(item);
  return {
    title: item?.product_title || item?.title || "Item",
    detail: [
      item?.variant_title,
      text && `${text.title}: ${[text.name, text.number].filter(Boolean).join(" ")}`,
      `Quantity: ${Number(quantity)}`,
    ]
      .filter(Boolean)
      .join(", "),
    amount,
  };
};

const orderButton = (order: Order) => ({ label: "View your order", url: orderLink(order) });

/** Everything the customer ordered, with amounts, address and payment method. */
const orderSummary = (order: Order) => {
  // Same format as the storefront
  const money = (amount: unknown) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: order.currency_code,
    }).format(Number(amount));
  const items = (order.items ?? []).flatMap((item) =>
    item ? [itemRow(item, item.quantity, money(Number(item.unit_price) * Number(item.quantity)))] : []
  );
  const totals: [string, string][] = [
    ["Subtotal", money(order.item_subtotal)],
    ["Delivery", money(order.shipping_subtotal)],
  ];
  // Returned, but missing from the type
  const discount = Number((order as { discount_subtotal?: unknown }).discount_subtotal ?? 0);
  if (discount > 0) totals.push(["Discount", `-${money(discount)}`]);
  if (Number(order.tax_total) > 0) totals.push(["Tax", money(order.tax_total)]);
  totals.push(["Total", money(order.total)]);

  const address = order.shipping_address;
  const isCashOnDelivery = (order.payment_collections ?? []).every((collection) =>
    collection?.payments?.every((payment) => payment?.provider_id === COD_PROVIDER)
  );

  return {
    items,
    totals,
    details: [
      {
        label: "Deliver to",
        lines: [
          [address?.first_name, address?.last_name].filter(Boolean).join(" "),
          address?.address_1,
          address?.address_2,
          [address?.city, address?.postal_code].filter(Boolean).join(", "),
          address?.phone,
        ].filter((line): line is string => !!line),
      },
      {
        label: "Delivery method",
        lines: [(order.shipping_methods ?? []).map((method) => method?.name).join(", ")],
      },
      {
        label: "Payment method",
        lines: isCashOnDelivery
          ? ["Cash on Delivery", `Amount due on delivery: ${money(order.total)}`]
          : ["Online payment"],
      },
    ].filter(({ lines }) => lines.some(Boolean)),
  };
};

const orderPlaced = async (container: MedusaContainer, { id }: { id: string }) => {
  const [order, supportEmail] = await Promise.all([loadOrder(container, id), getSupportEmail(container)]);
  const summary = orderSummary(order);
  return {
    id,
    messages: [
      toCustomer("order-confirmed", order.email, supportEmail, {
        subject: `Order #${order.display_id} confirmed`,
        heading: "Thank you for your order",
        intro: [`We received your order #${order.display_id}. We'll email you again when it ships.`],
        ...summary,
        button: orderButton(order),
      }),
      toStore("store-new-order", supportEmail, order.email ?? undefined, {
        subject: `New order #${order.display_id}`,
        heading: `New order #${order.display_id}`,
        intro: [`Placed by ${order.email}. Open it in the admin under Orders.`],
        ...summary,
      }),
    ],
  };
};

const orderCanceled = async (container: MedusaContainer, { id }: { id: string }) => {
  const [order, supportEmail] = await Promise.all([loadOrder(container, id), getSupportEmail(container)]);
  const { items } = orderSummary(order);
  return {
    id,
    messages: [
      toCustomer("order-cancelled", order.email, supportEmail, {
        subject: `Order #${order.display_id} cancelled`,
        heading: "Your order was cancelled",
        intro: [`Order #${order.display_id} is cancelled and won't be delivered.`],
        items,
        button: orderButton(order),
      }),
    ],
  };
};

/** The order is missing for the parcel of a return. */
const loadFulfillment = async (container: MedusaContainer, id: string) => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph(
    {
      entity: "fulfillment",
      fields: ["id", "items.*", "labels.*", "order.id"],
      filters: { id },
    },
    { throwIfKeyNotFound: true }
  );
  const fulfillment = data[0];
  const orderId = fulfillment.order?.id;
  if (!orderId) return;

  const [order, supportEmail] = await Promise.all([
    loadOrder(container, orderId),
    getSupportEmail(container),
  ]);
  const items = (fulfillment.items ?? []).map((item) =>
    itemRow(
      order.items?.find((orderItem) => orderItem?.id === item?.line_item_id) ?? item,
      item?.quantity
    )
  );
  return { fulfillment, order, supportEmail, items };
};

const shipmentCreated = async (container: MedusaContainer, { id }: { id: string }) => {
  const loaded = await loadFulfillment(container, id);
  if (!loaded) return { id, messages: [] };
  const { fulfillment, order, supportEmail, items } = loaded;

  return {
    id,
    messages: [
      toCustomer("order-shipped", order.email, supportEmail, {
        subject: `Order #${order.display_id} is on its way`,
        heading: "Your order is on its way",
        intro: [`These items from order #${order.display_id} have been shipped.`],
        items,
        details: (fulfillment.labels ?? []).flatMap((label) =>
          label?.tracking_number
            ? [
                {
                  label: "Tracking number",
                  lines: [label.tracking_number],
                  // The admin saves "#" when staff leave the link empty
                  link: /^https?:\/\//i.test(label.tracking_url ?? "") ? label.tracking_url : undefined,
                },
              ]
            : []
        ),
        button: orderButton(order),
      }),
    ],
  };
};

const deliveryCreated = async (container: MedusaContainer, { id }: { id: string }) => {
  const loaded = await loadFulfillment(container, id);
  if (!loaded) return { id, messages: [] };
  const { order, supportEmail, items } = loaded;

  return {
    id,
    messages: [
      toCustomer("order-delivered", order.email, supportEmail, {
        subject: `Order #${order.display_id} was delivered`,
        heading: "Your order was delivered",
        intro: [`These items from order #${order.display_id} have been delivered.`],
        items,
        button: orderButton(order),
      }),
    ],
  };
};

const returnRequested = async (
  container: MedusaContainer,
  { order_id, return_id }: { order_id: string; return_id: string }
) => {
  const [{ data }, order, supportEmail] = await Promise.all([
    container.resolve(ContainerRegistrationKeys.QUERY).graph(
      {
        entity: "return",
        fields: ["id", "no_notification", "items.*", "items.reason.label"],
        filters: { id: return_id },
      },
      { throwIfKeyNotFound: true }
    ),
    loadOrder(container, order_id),
    getSupportEmail(container),
  ]);
  const returned = (data[0].items ?? []).map((returnItem) => ({
    row: itemRow(
      order.items?.find((item) => item?.id === returnItem?.item_id),
      returnItem?.quantity
    ),
    reason: [returnItem?.reason?.label, returnItem?.note].filter(Boolean).join(", "),
  }));

  const messages = [
    toStore("store-return-requested", supportEmail, order.email ?? undefined, {
      subject: `Return requested for order #${order.display_id}`,
      heading: `Return requested for order #${order.display_id}`,
      intro: [`Customer: ${order.email}. Open the order in the admin to handle the return.`],
      items: returned.map(({ row, reason }) =>
        reason ? { ...row, detail: `${row.detail}. Reason: ${reason}` } : row
      ),
    }),
  ];
  if (!data[0].no_notification) {
    messages.push(
      toCustomer("return-requested", order.email, supportEmail, {
        subject: `Return request for order #${order.display_id}`,
        heading: "We received your return request",
        intro: [`Your return request for order #${order.display_id} includes these items.`],
        // Without the notes, which staff can write for themselves
        items: returned.map(({ row }) => row),
        button: orderButton(order),
      })
    );
  }
  return { id: return_id, messages };
};

const contactMessageCreated = async (container: MedusaContainer, { id }: { id: string }) => {
  const [{ data }, supportEmail] = await Promise.all([
    container.resolve(ContainerRegistrationKeys.QUERY).graph(
      { entity: "contact_message", fields: ["name", "email", "message"], filters: { id } },
      { throwIfKeyNotFound: true }
    ),
    getSupportEmail(container),
  ]);
  const { name, email, message } = data[0];
  return {
    id,
    messages: [
      toStore("store-contact-message", supportEmail, email, {
        subject: `New message from ${name}`,
        heading: "New contact message",
        intro: [],
        details: [
          { label: "From", lines: [name, email] },
          { label: "Message", lines: [message] },
        ],
        outro: ["Reply to this email to answer the customer."],
      }),
    ],
  };
};

// The id must not reveal the secret, because it is saved with the notification
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

type PasswordResetData = {
  entity_id: string;
  actor_type: string;
  token: string;
  metadata?: { country_code?: unknown };
};

/** The page of the admin where staff choose a new password */
export const adminPasswordResetLink = (container: MedusaContainer, token: string) => {
  const { admin } = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE);
  const backend = (process.env.BACKEND_PUBLIC_URL || "http://localhost:9000").replace(/\/+$/, "");
  return `${backend}${admin?.path ?? "/app"}/reset-password?token=${encodeURIComponent(token)}`;
};

const passwordReset = async (container: MedusaContainer, data: PasswordResetData) => {
  const body = (account: string, url: string): EmailBody => ({
    subject: "Reset your password",
    heading: "Reset your password",
    intro: [
      `Someone asked to reset the password of your ${account}. Use the button to choose a new one.`,
    ],
    button: { label: "Choose a new password", url },
    outro: [
      "The link works once and stops working after 15 minutes.",
      "If this wasn't you, ignore this email. Your password stays the same.",
    ],
  });
  const messages: Message[] = [];
  if (data.actor_type === "customer") {
    const link = passwordResetLink(data.token, data.metadata?.country_code);
    const supportEmail = await getSupportEmail(container);
    messages.push(
      toCustomer("password-reset", data.entity_id, supportEmail, body("account", link))
    );
  }
  if (data.actor_type === "user") {
    messages.push({
      template: "admin-password-reset",
      to: data.entity_id,
      content: renderEmail(
        body("admin account", adminPasswordResetLink(container, data.token))
      ),
    });
  }
  return { id: hash(data.token), messages };
};

type VerificationData = { entity_id: string; entity_type: string; code?: string };

const verificationRequested = async (container: MedusaContainer, data: VerificationData) => ({
  id: hash(data.code ?? data.entity_id),
  // There is no code when the address is already verified
  messages:
    data.entity_type === "email" && data.code
      ? [
          toCustomer("email-verification", data.entity_id, await getSupportEmail(container), {
            subject: "Your verification code",
            heading: "Verify your email address",
            intro: ["Enter this code in the store to verify your email address."],
            code: data.code,
            outro: [
              "The code stops working after 15 minutes.",
              "If you didn't create an account, ignore this email.",
            ],
          }),
        ]
      : [],
});

const stockAlertRestocked = async (container: MedusaContainer, { id }: { id: string }) => {
  const alert = await container
    .resolve<StockAlertModuleService>(STOCK_ALERT_MODULE)
    .retrieveStockAlert(id);
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_variant",
    fields: ["title", "product.title", "product.handle"],
    filters: { id: alert.variant_id },
  });
  const [variant] = data;
  if (!variant?.product) return { id, messages: [] };

  return {
    id,
    messages: [
      toCustomer("back-in-stock", alert.email, await getSupportEmail(container), {
        subject: `${variant.product.title} is back in stock`,
        heading: "It's back in stock",
        intro: ["You asked us to tell you when this option is available again."],
        items: [{ title: variant.product.title, detail: variant.title ?? "" }],
        button: {
          label: "View the product",
          url: productLink(variant.product.handle!, alert.country_code),
        },
        outro: [
          "We can't hold it for you, so it may sell out again.",
          "This is the only email you get for this request.",
        ],
      }),
    ],
  };
};

const cartReminder = async (container: MedusaContainer, { id }: { id: string }) => {
  const { cart_id, email } = await container
    .resolve<CartReminderModuleService>(CART_REMINDER_MODULE)
    .retrieveCartReminder(id);
  // They may have ordered, come back or changed the address after the reminder was planned
  if ((await getAbandonedCartEmail(container, cart_id)) !== email) return { id, messages: [] };

  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["items.*", "shipping_address.country_code"],
    filters: { id: cart_id },
  });
  const [cart] = data;
  const restoreToken = sealToken(container, "restore_cart", cart_id);
  const stopToken = sealToken(container, "cart_reminder", email);
  const message = toCustomer("cart-reminder", email, await getSupportEmail(container), {
    subject: "You left something in your cart",
    heading: "Your cart is waiting",
    intro: ["You left these products in your cart. Use the button to continue where you stopped."],
    items: (cart.items ?? []).flatMap((item) => (item ? [itemRow(item, item.quantity)] : [])),
    button: {
      label: "Back to your cart",
      url: restoreCartLink(restoreToken, cart.shipping_address?.country_code),
    },
    outro: ["Prices and stock can change. This is the only reminder for this cart."],
    footerLink: { label: "Stop reminders about my cart", url: unsubscribeLink(stopToken) },
  });
  return {
    id,
    messages: [{ ...message, oneClickUnsubscribe: oneClickUnsubscribeLink(stopToken) }],
  };
};

const newsletterMessage = async (
  container: MedusaContainer,
  { subject, body }: { subject: string; body: string },
  to: string
): Promise<Message> => {
  const token = sealToken(container, "newsletter", to);
  return {
    ...toCustomer("newsletter", to, await getSupportEmail(container), {
      subject,
      heading: subject,
      intro: body.split(/(?:\r?\n){2,}/),
      footerLink: { label: "Unsubscribe from our newsletter", url: unsubscribeLink(token) },
    }),
    oneClickUnsubscribe: oneClickUnsubscribeLink(token),
  };
};

const newsletterDelivery = async (container: MedusaContainer, { id }: { id: string }) => {
  const service = container.resolve<NewsletterModuleService>(NEWSLETTER_MODULE);
  const { newsletter_id, email } = await service.retrieveNewsletterDelivery(id);
  // They may have unsubscribed after staff pressed Send
  const [subscriber] = await service.listSubscribers({ email });
  if (!subscriber) return { id, messages: [] };

  const newsletter = await service.retrieveNewsletter(newsletter_id);
  return { id, messages: [await newsletterMessage(container, newsletter, email)] };
};

type NewsletterTestData = { id: string; newsletter_id: string; email: string };

const newsletterTest = async (container: MedusaContainer, data: NewsletterTestData) => {
  const { subject, body } = await container
    .resolve<NewsletterModuleService>(NEWSLETTER_MODULE)
    .retrieveNewsletter(data.newsletter_id);
  const newsletter = { subject: `[Test] ${subject}`, body };
  return { id: data.id, messages: [await newsletterMessage(container, newsletter, data.email)] };
};

/** Their data holds only ids, so a failed email can be built again later. */
const RETRYABLE = {
  "order.placed": orderPlaced,
  "order.canceled": orderCanceled,
  "order.return_requested": returnRequested,
  "shipment.created": shipmentCreated,
  "delivery.created": deliveryCreated,
  "contact.message_created": contactMessageCreated,
};

/** Their data holds a secret that must not be saved. */
const SECRET = {
  "auth.password_reset": passwordReset,
  "auth.verification_requested": verificationRequested,
};

/** Sent and retried by sendWaitingEmails in outbox.ts. */
const OUTBOX = {
  "cart.reminder": cartReminder,
  "newsletter.delivery": newsletterDelivery,
  "stock_alert.restocked": stockAlertRestocked,
};

/** Sent while staff wait for the answer, so there is no automatic retry. */
const TEST = { "newsletter.test": newsletterTest };

const BUILDERS = { ...RETRYABLE, ...SECRET, ...OUTBOX, ...TEST } as unknown as Record<
  string,
  (container: MedusaContainer, data: EventData) => Promise<EventEmails>
>;

export const RETRYABLE_EVENTS = Object.keys(RETRYABLE);

export const buildEmails = (container: MedusaContainer, event: string, data: EventData) =>
  BUILDERS[event](container, data);
