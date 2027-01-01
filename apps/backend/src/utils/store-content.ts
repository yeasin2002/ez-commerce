// The admin page can't bundle @medusajs/framework/zod, which loads server code.
// eslint-disable-next-line @medusajs/zod-import-source
import { z } from "zod";

// Shared by the API and the admin page "Store content".
// The storefront keeps a copy of STORE_CONTENT_DEFAULTS (src/config/store-content.ts) for when
// the backend can't be reached. A unit test compares the two.

const text = (max: number) =>
  z.string().trim().min(1, "This field is required").max(max, `Use ${max} characters or fewer`);
const optionalText = (max: number) =>
  z.string().trim().max(max, `Use ${max} characters or fewer`);

const parseUrl = (value: string) => {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
};
const isHttpsUrl = (value: string) =>
  /^https:\/\/[^\s\\]+$/i.test(value) && !!parseUrl(value)?.hostname;
const isPath = (value: string) => /^\/(?!\/)[^\s\\]*$/.test(value);
const hasCountry = (value: string) => /^\/[a-z]{2}(?:[/?#]|$)/i.test(value);

/** A page of the store without its country, such as /shop, or a full https address */
const optionalLink = z
  .string()
  .trim()
  .max(500, "Use 500 characters or fewer")
  .refine((value) => !value || isPath(value) || isHttpsUrl(value), {
    error: "Enter a page of the store, such as /shop, or an address that starts with https://",
  })
  .refine((value) => !hasCountry(value), {
    error: "Leave out the country, for example /shop instead of /bd/shop",
  });
const link = optionalLink.refine((value) => !!value, { error: "This field is required" });

const profileUrl = z
  .string()
  .trim()
  .max(500, "Use 500 characters or fewer")
  .refine((value) => !value || (isHttpsUrl(value) && parseUrl(value)!.pathname.length > 1), {
    error: "Enter the full address of your profile, starting with https://",
  });

// http is only for the local file storage of developers
const isImage = (value: string) =>
  isHttpsUrl(value) || /^http:\/\/localhost(?::\d+)?\/[^\s\\]+$/i.test(value);
const image = z.string().trim().max(1000).refine(isImage, { error: "Upload an image" });
const optionalImage = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => !value || isImage(value), { error: "Upload an image" });

const list = <T extends z.ZodType>(item: T, max: number) =>
  z.array(item).min(1, "Add at least one item").max(max, `Use ${max} items or fewer`);

const buttons = {
  button_label: text(40),
  button_link: link,
  second_button_label: optionalText(40),
  second_button_link: optionalLink,
};

const checkSecondButton = (
  value: { second_button_label: string; second_button_link: string },
  ctx: z.RefinementCtx
) => {
  if (!!value.second_button_label === !!value.second_button_link) return;
  ctx.addIssue({
    code: "custom",
    path: [value.second_button_label ? "second_button_link" : "second_button_label"],
    message: "Fill in both the text and the link of the second button, or neither",
  });
};

export const VALUE_PROP_ICONS = [
  "truck",
  "returns",
  "shield",
  "support",
  "card",
  "gift",
  "clock",
  "star",
] as const;

/** Every section is saved on its own, as one store_content document. */
export const storeContentSchemas = {
  // The emails read support_email from this document
  store_details: z.object({
    support_email: z.string().trim().max(254).pipe(z.email("Enter a valid email address")),
    phone: optionalText(40),
    opening_hours: optionalText(100),
    facebook_url: profileUrl,
    instagram_url: profileUrl,
    twitter_url: profileUrl,
    youtube_url: profileUrl,
  }),
  hero: z
    .object({
      image: optionalImage,
      eyebrow: optionalText(60),
      title: text(60),
      title_accent: optionalText(60),
      text: optionalText(400),
      ...buttons,
    })
    .superRefine(checkSecondButton),
  value_props: z.object({
    items: list(
      z.object({ icon: z.enum(VALUE_PROP_ICONS), title: text(40), text: optionalText(80) }),
      8
    ),
  }),
  feature_banner: z
    .object({
      image,
      image_eyebrow: optionalText(60),
      image_title: optionalText(80),
      eyebrow: optionalText(60),
      title: text(80),
      text: optionalText(400),
      ...buttons,
    })
    .superRefine(checkSecondButton),
  editorial_tiles: z.object({
    items: list(z.object({ image, title: text(60), caption: optionalText(80), link }), 6),
  }),
  marquee: z.object({ items: list(z.object({ text: text(60) }), 12) }),
  instagram: z.object({ title: text(60), items: list(z.object({ image }), 12) }),
  faq: z.object({
    text: optionalText(300),
    items: list(z.object({ question: text(200), answer: text(2000) }), 20),
  }),
};

export type StoreContentSection = keyof typeof storeContentSchemas;
export type StoreContent = {
  [Section in StoreContentSection]: z.infer<(typeof storeContentSchemas)[Section]>;
};

export const STORE_CONTENT_SECTIONS = Object.keys(storeContentSchemas) as StoreContentSection[];

const unsplash = (id: string, width: number, extra = "") =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=80${extra}`;

export const STORE_CONTENT_DEFAULTS: StoreContent = {
  store_details: {
    support_email: "FootyStyleHub@gmail.com",
    phone: "+1 (832) 387-6391",
    opening_hours: "24/7 Service",
    // Icons without a profile are hidden in the store
    facebook_url: "",
    instagram_url: "",
    twitter_url: "",
    youtube_url: "",
  },
  hero: {
    // Empty: the picture that comes with the storefront
    image: "",
    eyebrow: "New Season Drop",
    title: "Wear the",
    title_accent: "glory.",
    text: "Authentic kits, iconic silhouettes, and limited drops from the clubs that made the game. Every stitch, every crest — the way it should be.",
    button_label: "Shop New Arrivals",
    button_link: "/collections/new-arrivals",
    second_button_label: "Explore Collections",
    second_button_link: "/shop",
  },
  value_props: {
    items: [
      { icon: "truck", title: "Fast Delivery", text: "Dhaka 24–48 hours, elsewhere 2–4 days" },
      { icon: "returns", title: "30-Day Returns", text: "No-questions swap or refund" },
      { icon: "shield", title: "Authentic Only", text: "Officially licensed from source" },
      { icon: "support", title: "24/7 Support", text: "Real humans, usually under an hour" },
    ],
  },
  feature_banner: {
    image: unsplash("1543326727-cf6c39e8f84c", 1200, "&auto=format&fit=crop"),
    image_eyebrow: "Limited Edition",
    image_title: "2026 World\nCup Kits",
    eyebrow: "Now on the Pitch",
    title: "The kits have arrived.",
    text: "Every national team, every home and away shirt, delivered day-one. Shop early — sizes for the top teams sell out within hours of drop.",
    button_label: "Shop the World Cup",
    button_link: "/collections/world-cup-2026",
    second_button_label: "See Every Team",
    second_button_link: "/categories/national-teams",
  },
  editorial_tiles: {
    items: [
      {
        image: unsplash("1518604666860-9ed391f76460", 1000),
        title: "Anticipated Matchup",
        caption: "El Clásico Kits — Shop the Rivalry",
        link: "/categories/club-jerseys",
      },
      {
        image: unsplash("1552667466-07770ae110d0", 1000),
        title: "The Playmakers",
        caption: "Signature editions from top scorers",
        link: "/collections/best-sellers",
      },
      {
        image: unsplash("1489944440615-453fc2b6a9a9", 1000),
        title: "Champions of Europe",
        caption: "UCL winners' collection",
        link: "/collections/retro-legends",
      },
    ],
  },
  marquee: {
    items: [
      { text: "Cash on Delivery" },
      { text: "30-Day Returns" },
      { text: "Official Licensed Kits" },
      { text: "Delivery Across Bangladesh" },
      { text: "Secure Checkout" },
    ],
  },
  instagram: {
    title: "On the Feed",
    items: [
      { image: unsplash("1517466787929-bc90951d0974", 500) },
      { image: unsplash("1518604666860-9ed391f76460", 500) },
      { image: unsplash("1560272564-c83b66b1ad12", 500) },
      { image: unsplash("1543326727-cf6c39e8f84c", 500) },
      { image: unsplash("1526232761682-d26e03ac148e", 500) },
      { image: unsplash("1522778119026-d647f0596c20", 500) },
    ],
  },
  faq: {
    text: "Everything you need to know before you check out. Still stuck? Message our team — we usually reply within an hour.",
    items: [
      {
        question: "Are the kits officially licensed?",
        answer:
          "Yes. Every jersey ships direct from official brand distributors — Nike, adidas, Puma, and Castore — with authentic tagging and hologram verification.",
      },
      {
        question: "How long does shipping take?",
        answer:
          "Inside Dhaka: 24–48 hours, or the same day for orders placed before 1:00 PM. Elsewhere in Bangladesh: 2–4 days.",
      },
      {
        question: "How do I find my size?",
        answer:
          "Kits fit true to size; go up one for a looser fit. Not sure? Message our team before you order.",
      },
      {
        question: "What's your return policy?",
        answer: "30 days for unworn, unwashed kits with their tags on.",
      },
      {
        question: "Do you restock sold-out kits?",
        answer:
          "Popular kits restock every 2–3 weeks. Save them to your wishlist to find them again quickly.",
      },
    ],
  },
};

/**
 * The saved sections over the defaults. A field that didn't exist yet when the section was
 * saved gets its default. A section that no longer fits its schema is replaced as a whole.
 */
export const withDefaults = (saved: { key: string; value: Record<string, unknown> }[]) => {
  const content: Record<string, unknown> = { ...STORE_CONTENT_DEFAULTS };
  for (const section of STORE_CONTENT_SECTIONS) {
    const value = saved.find(({ key }) => key === section)?.value;
    if (!value) continue;
    const result = storeContentSchemas[section].safeParse({
      ...STORE_CONTENT_DEFAULTS[section],
      ...value,
    });
    if (result.success) content[section] = result.data;
  }
  return content as StoreContent;
};
