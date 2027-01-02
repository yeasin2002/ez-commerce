// The admin page can't bundle @medusajs/framework/zod, which loads server code.
// eslint-disable-next-line @medusajs/zod-import-source
import { z } from "zod";

// Text that a buyer has printed, engraved or sewn on a product, for an extra price.
// Shared by the API and the product page of the admin.

/** The metadata key of both the product's option and the cart or order line's text */
export const PERSONALISATION_KEY = "personalisation";

/** What staff set on a product. Without it, or when it isn't valid, the option is off. */
export const personalisationOptionSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1, "Enter a name").max(60, "Use 60 characters or fewer"),
  /** By currency code. Not offered in a currency without a price. */
  prices: z.record(
    z.string(),
    z.number("Enter a price").min(0, "A price can't be below 0").max(1_000_000)
  ),
  name_max: z
    .number("Enter the longest name")
    .int()
    .min(1, "Allow at least 1 character")
    .max(40, "Allow 40 characters or fewer"),
  has_number: z.boolean(),
});

export type PersonalisationOption = z.infer<typeof personalisationOptionSchema>;

/** What is saved on a cart or order line. Only the server writes it. */
export type Personalisation = {
  title: string;
  name: string;
  number: string;
  /** For one piece, already in the unit price. Null when it can't be ordered in this currency. */
  price: number | null;
  currency_code: string;
};

type WithMetadata = { metadata?: Record<string, unknown> | null } | null | undefined;

export const getPersonalisation = (line: WithMetadata) =>
  (line?.metadata?.[PERSONALISATION_KEY] as Personalisation | undefined) || undefined;

/** The option with its price in this currency, when buyers can use it now. */
export const getPersonalisationOffer = (product: WithMetadata, currencyCode: string) => {
  const { data: option } = personalisationOptionSchema.safeParse(
    product?.metadata?.[PERSONALISATION_KEY]
  );
  const price = option?.prices[currencyCode];
  return option?.enabled && price !== undefined ? { ...option, price } : undefined;
};

// Letters of every language, with the joiners that Bengali needs
const NAME = /^(?=.*\p{L})[\p{L}\p{M}\u200c\u200d .'-]+$/u;
const NUMBER = /^\d{1,2}$/;

/** The cleaned text, or why it can't be used. The storefront has a copy of these rules. */
export const checkPersonalisationText = (
  option: Pick<PersonalisationOption, "name_max" | "has_number">,
  input: { name?: string; number?: string }
): { name: string; number: string; error?: undefined } | { error: string } => {
  const name = (input.name ?? "").normalize("NFC").replace(/^ +| +$/g, "").replace(/ {2,}/g, " ");
  const number = (input.number ?? "").trim();

  if (!name && !(option.has_number && number)) {
    return { error: option.has_number ? "Enter a name or a number" : "Enter a name" };
  }
  if ([...name].length > option.name_max) {
    return { error: `Use ${option.name_max} characters or fewer for the name` };
  }
  if (name && !NAME.test(name)) {
    return { error: "Use only letters, spaces, dots, hyphens and apostrophes in the name" };
  }
  if (number && !option.has_number) return { error: "This product has no number" };
  if (number && !NUMBER.test(number)) return { error: "Use a number from 0 to 99" };
  return { name, number };
};
