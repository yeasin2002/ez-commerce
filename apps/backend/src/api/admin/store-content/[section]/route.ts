import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import {
  STORE_CONTENT_DEFAULTS,
  STORE_CONTENT_SECTIONS,
  StoreContentSection,
} from "../../../../utils/store-content";
import { resetStoreContentWorkflow } from "../../../../workflows/reset-store-content";
import { saveStoreContentWorkflow } from "../../../../workflows/save-store-content";

const getSection = (req: MedusaRequest) => {
  const section = req.params.section as StoreContentSection;
  if (!STORE_CONTENT_SECTIONS.includes(section)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This section doesn't exist");
  }
  return section;
};

export async function POST(req: MedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  const key = getSection(req);
  const { result } = await saveStoreContentWorkflow(req.scope).run({
    input: { key, value: req.validatedBody },
  });

  return res.status(200).json({ section: key, value: result.value });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const key = getSection(req);
  await resetStoreContentWorkflow(req.scope).run({ input: { key } });

  return res.status(200).json({ section: key, value: STORE_CONTENT_DEFAULTS[key] });
}
