/** Props for a link typed in the admin: a page of the store or an https address. */
export const contentLink = (link: string, countryCode: string) =>
  /^https:\/\//i.test(link)
    ? { href: link, target: "_blank", rel: "noreferrer" }
    : { href: `/${countryCode}${link === "/" ? "" : link}` };
