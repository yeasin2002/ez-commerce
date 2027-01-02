import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { isEmailEnabled } from "../../../emails/send";
import { NEWSLETTER_MODULE } from "../../../modules/newsletter";
import NewsletterModuleService from "../../../modules/newsletter/service";
import { saveNewsletterWorkflow } from "../../../workflows/save-newsletter";
import { AdminListNewslettersSchema, SaveNewsletterSchema } from "./middlewares";

const COUNTS = `
  select newsletter_id,
    count(*)::int as total,
    (count(*) filter (where status = 'sent'))::int as sent,
    (count(*) filter (where status = 'failed'))::int as failed
  from newsletter_delivery
  where newsletter_id = any(?)
  group by newsletter_id
`;
type Counts = { newsletter_id: string; total: number; sent: number; failed: number };

/** `total` is how many people it was meant for. Someone who unsubscribed meanwhile isn't emailed. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { limit, offset } = req.validatedQuery as AdminListNewslettersSchema;
  const [newsletters, count] = await req.scope
    .resolve<NewsletterModuleService>(NEWSLETTER_MODULE)
    .listAndCountNewsletters({}, { take: limit, skip: offset, order: { created_at: "DESC" } });
  const { rows } = await req.scope
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .raw<{ rows: Counts[] }>(COUNTS, [newsletters.map(({ id }) => id)]);
  const counts = new Map(rows.map(({ newsletter_id, ...numbers }) => [newsletter_id, numbers]));

  res.json({
    newsletters: newsletters.map((newsletter) => ({
      ...newsletter,
      ...(counts.get(newsletter.id) ?? { total: 0, sent: 0, failed: 0 }),
    })),
    count,
    limit,
    offset,
    email_enabled: isEmailEnabled(),
  });
}

export async function POST(req: MedusaRequest<SaveNewsletterSchema>, res: MedusaResponse) {
  const { result } = await saveNewsletterWorkflow(req.scope).run({ input: req.validatedBody });
  res.json({ newsletter: result });
}
