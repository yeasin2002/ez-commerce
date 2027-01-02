import { randomUUID } from "node:crypto";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { STORE_CONTENT_MODULE } from "../../../modules/store_content";
import StoreContentModuleService from "../../../modules/store_content/service";
import { SIZE_GUIDES_KEY, SizeGuidesInput } from "../../../utils/size-guides";
import { saveStoreContentWorkflow } from "../../../workflows/save-store-content";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: StoreContentModuleService = req.scope.resolve(STORE_CONTENT_MODULE);
  const [saved] = await service.listStoreContents({ key: SIZE_GUIDES_KEY });

  return res.status(200).json({ size_guides: saved?.value.items ?? [] });
}

/** Replaces the whole list. */
export async function POST(req: MedusaRequest<SizeGuidesInput>, res: MedusaResponse) {
  const items = req.validatedBody.size_guides.map((guide) => ({
    ...guide,
    id: guide.id ?? randomUUID(),
  }));
  await saveStoreContentWorkflow(req.scope).run({
    input: { key: SIZE_GUIDES_KEY, value: { items } },
  });

  return res.status(200).json({ size_guides: items });
}
