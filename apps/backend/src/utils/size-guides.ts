// The admin page can't bundle @medusajs/framework/zod, which loads server code.
// eslint-disable-next-line @medusajs/zod-import-source
import { z } from "zod";

// Shared by the API and the admin page "Size guides".

/** The store_content document that holds the guides */
export const SIZE_GUIDES_KEY = "size_guides";

const rowsSchema = z
  .array(z.array(z.string().trim().max(60, "Use 60 characters or fewer in a cell")).min(2).max(12), {
    error: "Enter the sizes",
  })
  .min(2, "Enter the column names and at least one size")
  .max(50, "Use 50 rows or fewer")
  .refine((rows) => rows.every((row) => row.length === rows[0].length), {
    error: "Every row needs the same number of columns",
  });

export const sizeGuidesSchema = z.object({
  size_guides: z
    .array(
      z.object({
        // New guides get theirs from the server
        id: z.string().max(60).optional(),
        title: z.string().trim().min(1, "Enter a name").max(80, "Use 80 characters or fewer"),
        text: z.string().trim().max(1000, "Use 1000 characters or fewer"),
        // The first row holds the column names
        rows: rowsSchema,
        category_ids: z.array(z.string()).max(200),
      })
    )
    .max(50, "Use 50 guides or fewer"),
});

export type SizeGuidesInput = z.infer<typeof sizeGuidesSchema>;
export type SizeGuide = SizeGuidesInput["size_guides"][number] & { id: string };
