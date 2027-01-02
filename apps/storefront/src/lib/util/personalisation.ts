// Text that a buyer has printed, engraved or sewn on a product, for an extra price.
// The rules are a copy of src/utils/personalisation.ts in the backend, which has the last word.

export type PersonalisationText = { name: string; number: string };

export type PersonalisationOffer = {
  title: string;
  /** For one piece, in the currency of the customer */
  price: number;
  name_max: number;
  has_number: boolean;
};

export type Personalisation = PersonalisationText & {
  title: string;
  price: number | null;
};

type WithPersonalisation = {
  metadata?: Record<string, unknown> | null;
  personalisation?: Personalisation | null;
};

/** What staff offer for a product. Undefined when it is off or has no price in this currency. */
export const getPersonalisationOffer = (
  product: { metadata?: Record<string, unknown> | null },
  currencyCode: string | null | undefined,
): PersonalisationOffer | undefined => {
  const option = product.metadata?.personalisation as
    | (Omit<PersonalisationOffer, "price"> & {
        enabled?: boolean;
        prices?: Record<string, number>;
      })
    | undefined;
  const price = option?.prices?.[currencyCode ?? ""];
  if (!option?.enabled || price === undefined) return undefined;
  const { title, name_max, has_number } = option;
  return { title, name_max, has_number, price };
};

/** The text of a cart or order line, if it has one. */
export const getPersonalisation = (
  item: WithPersonalisation,
): Personalisation | undefined =>
  item.personalisation ??
  (item.metadata?.personalisation as Personalisation | undefined) ??
  undefined;

export const formatPersonalisation = ({ name, number }: PersonalisationText) =>
  [name, number].filter(Boolean).join(" ");

/** Why this text can't be used, or null. */
export const checkPersonalisationText = (
  { name_max, has_number }: PersonalisationOffer,
  text: PersonalisationText,
): string | null => {
  const name = text.name.normalize("NFC").trim().replace(/ {2,}/g, " ");
  const number = text.number.trim();

  if (!name && !(has_number && number))
    return has_number ? "Enter a name or a number" : "Enter a name";
  if ([...name].length > name_max)
    return `Use ${name_max} characters or fewer for the name`;
  if (name && !/^(?=.*\p{L})[\p{L}\p{M}\u200c\u200d .'-]+$/u.test(name))
    return "Use only letters, spaces, dots, hyphens and apostrophes in the name";
  if (number && !/^\d{1,2}$/.test(number)) return "Use a number from 0 to 99";
  return null;
};
