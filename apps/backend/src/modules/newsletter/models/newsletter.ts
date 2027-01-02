import { model } from "@medusajs/framework/utils";

const Newsletter = model.define("newsletter", {
  id: model.id({ prefix: "nl" }).primaryKey(),
  subject: model.text(),
  /** Plain text. An empty line starts a new paragraph. */
  body: model.text(),
  status: model.enum(["draft", "sending", "sent"]).default("draft"),
});

export default Newsletter;
