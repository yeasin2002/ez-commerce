import type { NotificationContent } from "@medusajs/framework/types";

// The name shown in the storefront (BRANDING in src/config/branding.tsx)
export const BRAND = "EzCommerce";

export type EmailBody = {
  subject: string;
  heading: string;
  intro: string[];
  /** A code to copy */
  code?: string;
  button?: { label: string; url: string };
  items?: { title: string; detail: string; amount?: string }[];
  /** The last row is the total */
  totals?: [label: string, amount: string][];
  details?: { label: string; lines: string[]; link?: string }[];
  outro?: string[];
  supportEmail?: string;
  /** Small, at the very end */
  footerLink?: { label: string; url: string };
};

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ENTITIES[character]);

const FONT = "font-family:Helvetica,Arial,sans-serif;";
const paragraph = (text: string) =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#111111;">${escape(text).replace(/\n/g, "<br>")}</p>`;
const row = (left: string, right: string, style = "") =>
  `<tr><td style="padding:12px 12px 12px 0;border-top:1px solid #e5e5e5;font-size:15px;line-height:22px;color:#111111;${style}">${left}</td>` +
  `<td align="right" valign="top" style="padding:12px 0;border-top:1px solid #e5e5e5;font-size:15px;line-height:22px;color:#111111;white-space:nowrap;${style}">${right}</td></tr>`;
const table = (rows: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">${rows}</table>`;

const renderHtml = (email: EmailBody) => {
  const { items = [], totals = [], details = [], outro = [], button, code, supportEmail, footerLink } = email;
  const sections = [
    `<h1 style="margin:0 0 16px;font-size:26px;line-height:32px;color:#000000;">${escape(email.heading)}</h1>`,
    ...email.intro.map(paragraph),
    code &&
      `<p style="margin:8px 0 24px;padding:16px;background:#f5f5f5;font-family:monospace;font-size:18px;line-height:26px;color:#000000;word-break:break-all;">${escape(code)}</p>`,
    button &&
      `<p style="margin:8px 0 28px;"><a href="${escape(button.url)}" style="display:inline-block;padding:14px 28px;border-radius:9999px;background:#000000;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">${escape(button.label)}</a></p>`,
    items.length > 0 &&
      table(
        items
          .map(({ title, detail, amount = "" }) =>
            row(
              `<strong>${escape(title)}</strong><br><span style="color:#555555;">${escape(detail)}</span>`,
              escape(amount)
            )
          )
          .join("")
      ),
    totals.length > 0 &&
      table(
        totals
          .map(([label, amount], index) =>
            row(escape(label), escape(amount), index === totals.length - 1 ? "font-weight:bold;" : "")
          )
          .join("")
      ),
    ...details.map(
      ({ label, lines, link }) =>
        `<p style="margin:0 0 20px;font-size:15px;line-height:22px;color:#111111;word-break:break-word;"><strong>${escape(label)}</strong><br>${lines
          .map((line) => escape(line).replace(/\n/g, "<br>"))
          .join("<br>")}${link ? `<br><a href="${escape(link)}" style="color:#000000;">${escape(link)}</a>` : ""}</p>`
    ),
    ...outro.map(paragraph),
  ];

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escape(email.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;"><tr><td align="center" style="padding:16px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;${FONT}">
<tr><td style="padding:20px 24px;background:#000000;color:#ffffff;font-size:20px;font-weight:bold;">${escape(BRAND)}</td></tr>
<tr><td style="padding:28px 24px 12px;">
${sections.filter(Boolean).join("\n")}
</td></tr>
${
  supportEmail
    ? `<tr><td style="padding:16px 24px 24px;border-top:1px solid #e5e5e5;font-size:13px;line-height:20px;color:#555555;">Questions? Write to ${escape(supportEmail)}.</td></tr>`
    : ""
}
${
  footerLink
    ? `<tr><td style="padding:16px 24px 24px;border-top:1px solid #e5e5e5;font-size:13px;line-height:20px;"><a href="${escape(footerLink.url)}" style="color:#555555;">${escape(footerLink.label)}</a></td></tr>`
    : ""
}
</table>
</td></tr></table>
</body>
</html>`;
};

const renderText = (email: EmailBody) => {
  const { items = [], totals = [], details = [], outro = [], button, code, supportEmail, footerLink } = email;
  return [
    email.heading,
    ...email.intro,
    code,
    button && `${button.label}: ${button.url}`,
    items
      .map(({ title, detail, amount }) => [title, detail, amount].filter(Boolean).join(" - "))
      .join("\n"),
    totals.map(([label, amount]) => `${label}: ${amount}`).join("\n"),
    ...details.map(({ label, lines, link }) => [`${label}:`, ...lines, link].filter(Boolean).join("\n")),
    ...outro,
    supportEmail && `Questions? Write to ${supportEmail}.`,
    footerLink && `${footerLink.label}: ${footerLink.url}`,
    BRAND,
  ]
    .filter(Boolean)
    .join("\n\n");
};

/** The only place that builds HTML. It escapes everything it is given. */
export const renderEmail = (email: EmailBody): NotificationContent => ({
  subject: email.subject,
  text: renderText(email),
  html: renderHtml(email),
});
