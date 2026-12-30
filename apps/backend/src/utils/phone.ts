/** Digits only, with Bangladeshi numbers in their local form: +880 1711-000111 becomes 01711000111. */
export const normalizePhone = (phone: string) =>
  phone.replace(/\D/g, "").replace(/^(00)?8800?/, "0");
