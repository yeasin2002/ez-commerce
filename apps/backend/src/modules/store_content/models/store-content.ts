import { model } from "@medusajs/framework/utils";

// One document per section of src/utils/store-content.ts, such as "hero" or "store_details"
const StoreContent = model.define("store_content", {
  id: model.id().primaryKey(),
  key: model.text().unique(),
  value: model.json(),
});

export default StoreContent;
