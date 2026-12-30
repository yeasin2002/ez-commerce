// Forms have one name field, while Medusa stores a first and a last name.
export function splitFullName(fullName: string) {
  const [first_name, ...rest] = fullName.trim().split(/\s+/);
  return { first_name, last_name: rest.join(" ") };
}

export function joinFullName(person?: {
  first_name?: string | null;
  last_name?: string | null;
}) {
  return [person?.first_name, person?.last_name].filter(Boolean).join(" ");
}
