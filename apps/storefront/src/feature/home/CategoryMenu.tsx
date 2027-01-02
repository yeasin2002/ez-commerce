"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCategories } from "@lib/hooks/api/use-categories";
import { getCategoryTree, type CategoryNode } from "@lib/util/category-tree";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";
import type { ElementType } from "react";

interface CategoryLinksProps {
  nodes: CategoryNode[];
  countryCode: string;
  /** Wraps each link, to close the menu it is in. */
  Close: ElementType;
  className?: string;
  isChild?: boolean;
}

/** Category links with their sub-categories indented below them. */
export function CategoryLinks({
  nodes,
  countryCode,
  Close,
  className,
  isChild = false,
}: CategoryLinksProps) {
  return (
    <ul className={className}>
      {nodes.map(({ category, children }) => (
        <li key={category.id} className="min-w-0 break-inside-avoid">
          <Close asChild>
            <Link
              href={`/${countryCode}/categories/${category.handle}`}
              className={cn(
                "block py-1.5 text-sm transition-colors",
                isChild
                  ? "text-mute hover:text-ink"
                  : "font-medium text-ink hover:text-mute",
              )}
            >
              {category.name}
            </Link>
          </Close>
          {children.length > 0 && (
            <CategoryLinks
              nodes={children}
              countryCode={countryCode}
              Close={Close}
              className="pl-4"
              isChild
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** The button next to "Shop" that opens the categories. Hidden without any. */
export function CategoryMenu({ countryCode }: { countryCode: string }) {
  const { data: categories = [] } = useCategories();
  if (categories.length === 0) return null;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Shop categories"
          className="group rounded-full"
        >
          <ChevronDown className="transition-transform group-aria-expanded:rotate-180" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Shop categories"
          sideOffset={16}
          collisionPadding={16}
          className="z-50 max-h-(--radix-popover-content-available-height) w-xl overflow-y-auto border border-hairline-soft bg-canvas p-6 text-ink shadow-lg outline-none"
        >
          <CategoryLinks
            nodes={getCategoryTree(categories)}
            countryCode={countryCode}
            Close={Popover.Close}
            className="columns-3 gap-6"
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
