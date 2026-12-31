import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { CONTACT_MODULE } from "../../../modules/contact";
import ContactModuleService from "../../../modules/contact/service";
import { AdminListContactMessagesSchema } from "./middlewares";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { status, limit, offset } = req.validatedQuery as AdminListContactMessagesSchema;
  const service: ContactModuleService = req.scope.resolve(CONTACT_MODULE);

  const [messages, count] = await service.listAndCountContactMessages(status ? { status } : {}, {
    take: limit,
    skip: offset,
    order: { created_at: "DESC", id: "DESC" },
  });

  return res.status(200).json({ messages, count, limit, offset });
}
