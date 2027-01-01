// The content the store shows until the owner edits it in the admin, and when the backend can't be
// reached. Keep it equal to STORE_CONTENT_DEFAULTS in apps/backend/src/utils/store-content.ts;
// a unit test of the backend compares the two.

type Buttons = {
  button_label: string;
  button_link: string;
  second_button_label: string;
  second_button_link: string;
};

export type ValuePropIcon =
  | "truck"
  | "returns"
  | "shield"
  | "support"
  | "card"
  | "gift"
  | "clock"
  | "star";

export type StoreContent = {
  store_details: {
    support_email: string;
    phone: string;
    opening_hours: string;
    facebook_url: string;
    instagram_url: string;
    twitter_url: string;
    youtube_url: string;
  };
  hero: Buttons & {
    image: string;
    eyebrow: string;
    title: string;
    title_accent: string;
    text: string;
  };
  value_props: {
    items: { icon: ValuePropIcon; title: string; text: string }[];
  };
  feature_banner: Buttons & {
    image: string;
    image_eyebrow: string;
    image_title: string;
    eyebrow: string;
    title: string;
    text: string;
  };
  editorial_tiles: {
    items: { image: string; title: string; caption: string; link: string }[];
  };
  marquee: { items: { text: string }[] };
  instagram: { title: string; items: { image: string }[] };
  faq: { text: string; items: { question: string; answer: string }[] };
};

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
      {
        icon: "truck",
        title: "Fast Delivery",
        text: "Dhaka 24–48 hours, elsewhere 2–4 days",
      },
      {
        icon: "returns",
        title: "30-Day Returns",
        text: "No-questions swap or refund",
      },
      {
        icon: "shield",
        title: "Authentic Only",
        text: "Officially licensed from source",
      },
      {
        icon: "support",
        title: "24/7 Support",
        text: "Real humans, usually under an hour",
      },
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
