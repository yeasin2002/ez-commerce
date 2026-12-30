import { model } from "@medusajs/framework/utils";

const Review = model
  .define("review", {
    id: model.id().primaryKey(),
    product_id: model.text(),
    customer_id: model.text(),
    order_id: model.text(),
    rating: model.number(),
    title: model.text().nullable(),
    content: model.text(),
    customer_name: model.text(),
    status: model.enum(["pending", "approved", "rejected"]).default("pending"),
  })
  .indexes([
    { on: ["customer_id", "product_id"], unique: true },
    { on: ["product_id", "status"] },
  ])
  .checks([
    {
      name: "review_rating_check",
      expression: (columns) => `${columns.rating} between 1 and 5`,
    },
  ]);

export default Review;
