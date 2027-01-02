import { HttpTypes } from "@medusajs/types";

type Category = HttpTypes.StoreProductCategory;
export type CategoryNode = { category: Category; children: CategoryNode[] };

/**
 * Nests a flat category list. Without `parentId` it starts at the top, which
 * includes categories whose parent isn't in the list, e.g. a hidden one.
 */
export const getCategoryTree = (
  categories: Category[],
  parentId?: string,
): CategoryNode[] => {
  const ids = new Set(categories.map(({ id }) => id));
  return categories
    .filter(({ parent_category_id: parent }) =>
      parentId ? parent === parentId : !parent || !ids.has(parent),
    )
    .map((category) => ({
      category,
      // Without this category, so two that are each other's parent can't loop forever
      children: getCategoryTree(
        categories.filter(({ id }) => id !== category.id),
        category.id,
      ),
    }));
};

/** The category and everything below it. Medusa only matches exact categories. */
export const getCategoryIds = (
  categories: Category[],
  categoryId: string,
): string[] => {
  const collect = (nodes: CategoryNode[]): string[] =>
    nodes.flatMap((node) => [node.category.id, ...collect(node.children)]);
  return [categoryId, ...collect(getCategoryTree(categories, categoryId))];
};
