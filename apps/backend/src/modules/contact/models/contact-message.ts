import { model } from "@medusajs/framework/utils";

const ContactMessage = model.define("contact_message", {
  id: model.id().primaryKey(),
  name: model.text(),
  email: model.text(),
  message: model.text(),
  status: model.enum(["new", "resolved"]).default("new"),
});

export default ContactMessage;
