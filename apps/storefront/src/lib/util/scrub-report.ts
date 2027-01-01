const PERSONAL_DATA: [RegExp, string][] = [
  // Query strings carry reset tokens, login codes and email addresses
  [/((?:https?:\/\/|\/)[^\s?#"']*)\?[^\s"']*/g, "$1"],
  [/[\w.+-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[token]"],
  [/(?<!\w)\+?\d[\d\s-]{8,}\d(?!\w)/g, "[phone]"],
];

/** Removes email addresses, phone numbers and tokens from every text in an error report. */
export const scrub = <T>(value: T): T => {
  if (typeof value === "string") {
    return PERSONAL_DATA.reduce<string>(
      (text, [pattern, replacement]) => text.replace(pattern, replacement),
      value,
    ) as T;
  }
  if (Array.isArray(value)) return value.map(scrub) as T;
  // Class instances are left alone, for example the ones Sentry works with internally
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, scrub(item)]),
    ) as T;
  }
  return value;
};

/** Sentry collects all of this unless told otherwise. */
export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  hostName: false,
  stackFrameVariables: false,
};
