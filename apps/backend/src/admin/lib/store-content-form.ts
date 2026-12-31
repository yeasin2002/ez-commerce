import type { StoreContentSection } from "../../utils/store-content";

export type Field = {
  name: string;
  label: string;
  type?: "textarea" | "image" | "icon";
  hint?: string;
};

export type SectionForm = {
  section: StoreContentSection;
  title: string;
  description: string;
  fields: Field[];
  /** The repeated part of a section, saved under "items" */
  items?: { label: string; max: number; fields: Field[] };
};

const LINK_HINT = "A page of the store, such as /shop, or an address that starts with https://";

const BUTTONS: Field[] = [
  { name: "button_label", label: "Button text" },
  { name: "button_link", label: "Button link", hint: LINK_HINT },
  { name: "second_button_label", label: "Second button text", hint: "Empty: no second button" },
  { name: "second_button_link", label: "Second button link" },
];

export const SECTION_FORMS: SectionForm[] = [
  {
    section: "store_details",
    title: "Store details",
    description: "Contact page, footer and emails",
    fields: [
      {
        name: "support_email",
        label: "Support email",
        hint: "Customers write to this address. Once saved, store emails use it too.",
      },
      { name: "phone", label: "Phone", hint: "Empty: hidden" },
      { name: "opening_hours", label: "Opening hours", hint: "Empty: hidden" },
      { name: "facebook_url", label: "Facebook profile", hint: "Empty: no icon in the store" },
      {
        name: "instagram_url",
        label: "Instagram profile",
        hint: "Also turns on the Follow link above the Instagram pictures",
      },
      { name: "twitter_url", label: "Twitter profile" },
      { name: "youtube_url", label: "YouTube channel" },
    ],
  },
  {
    section: "hero",
    title: "Hero",
    description: "The large picture at the top of the homepage",
    fields: [
      {
        name: "image",
        label: "Picture",
        type: "image",
        hint: "Landscape, at least 1920 pixels wide. Empty: the picture that comes with the store.",
      },
      { name: "eyebrow", label: "Small text above the title" },
      { name: "title", label: "Title" },
      { name: "title_accent", label: "Second line of the title, in italics" },
      { name: "text", label: "Text", type: "textarea" },
      ...BUTTONS,
    ],
  },
  {
    section: "value_props",
    title: "Promises",
    description: "The row of icons below the hero. Four fit in a row.",
    fields: [],
    items: {
      label: "Promise",
      max: 8,
      fields: [
        { name: "icon", label: "Icon", type: "icon" },
        { name: "title", label: "Title" },
        { name: "text", label: "Text" },
      ],
    },
  },
  {
    section: "feature_banner",
    title: "Feature banner",
    description: "A picture next to a text with buttons",
    fields: [
      { name: "image", label: "Picture", type: "image" },
      { name: "image_eyebrow", label: "Small text on the picture" },
      { name: "image_title", label: "Title on the picture", type: "textarea" },
      { name: "eyebrow", label: "Small text above the title" },
      { name: "title", label: "Title" },
      { name: "text", label: "Text", type: "textarea" },
      ...BUTTONS,
    ],
  },
  {
    section: "editorial_tiles",
    title: "Picture tiles",
    description: "Tall pictures that link to a page. Three fit in a row.",
    fields: [],
    items: {
      label: "Tile",
      max: 6,
      fields: [
        { name: "image", label: "Picture", type: "image" },
        { name: "title", label: "Title" },
        { name: "caption", label: "Small text above the title" },
        { name: "link", label: "Link", hint: LINK_HINT },
      ],
    },
  },
  {
    section: "marquee",
    title: "Moving promo text",
    description: "The black bar with moving text",
    fields: [],
    items: { label: "Text", max: 12, fields: [{ name: "text", label: "Text" }] },
  },
  {
    section: "instagram",
    title: "Instagram pictures",
    description: "Six fit in a row on a computer, two on a phone",
    fields: [{ name: "title", label: "Title" }],
    items: {
      label: "Picture",
      max: 12,
      fields: [{ name: "image", label: "Picture", type: "image", hint: "Square" }],
    },
  },
  {
    section: "faq",
    title: "FAQ",
    description: "Questions and answers at the bottom of the homepage",
    fields: [{ name: "text", label: "Text next to the questions", type: "textarea" }],
    items: {
      label: "Question",
      max: 20,
      fields: [
        { name: "question", label: "Question" },
        { name: "answer", label: "Answer", type: "textarea" },
      ],
    },
  },
];
