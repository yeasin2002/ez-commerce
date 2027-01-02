"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useRegion } from "@lib/hooks/api/use-regions";
import { getCategoryTree, type CategoryNode } from "@lib/util/category-tree";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useShopProducts, type ShopScope } from "./use-shop-products";

interface ShopSidebarProps {
  countryCode: string;
  scope?: ShopScope;
}

export function ShopSidebar({ countryCode, scope }: ShopSidebarProps) {
  return (
    <>
      <aside className="hidden lg:block">
        <ShopFilters countryCode={countryCode} scope={scope} />
      </aside>

      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="lg"
            className="w-full rounded-full lg:hidden"
          >
            <SlidersHorizontal />
            Filters
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="bg-canvas text-ink pt-safe pb-safe">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription className="sr-only">
              Choose which products are shown
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6">
            <ShopFilters countryCode={countryCode} scope={scope} />
          </div>
          <div className="p-6">
            <SheetClose asChild>
              <Button size="lg" className="w-full rounded-full">
                Show products
              </Button>
            </SheetClose>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export const getRatingLabel = (stars: number) =>
  stars >= 5 ? `${stars} stars` : `${stars}+ stars`;

const HEADING = "mb-4 text-sm font-semibold uppercase tracking-wider";

function ShopFilters({ countryCode, scope }: ShopSidebarProps) {
  const { region } = useRegion(countryCode);
  const {
    filters,
    setFilters,
    categories,
    category,
    availableSizes,
    availableColors,
    availableBrands,
    availableRatings,
  } = useShopProducts(countryCode, scope);
  const {
    size: sizes,
    color: colors,
    brand: brands,
    rating,
    minPrice,
    maxPrice,
    inStock,
  } = filters;

  // Only the sub-categories on a category page
  const tree = getCategoryTree(categories, scope?.categoryId);

  // Keeps the selected rating visible when no loaded product has it
  const ratingChoices =
    rating === null || availableRatings.includes(rating)
      ? availableRatings
      : [...availableRatings, rating];

  const handlePriceSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const parse = (name: string) => {
      const value = data.get(name);
      return value ? Number(value) : null;
    };
    const min = parse("min");
    const max = parse("max");
    const isReversed = min !== null && max !== null && min > max;
    setFilters({
      minPrice: isReversed ? max : min,
      maxPrice: isReversed ? min : max,
    });
  };

  return (
    <div className="flex flex-col gap-8 text-ink">
      {tree.length > 0 && (
        <section>
          <h2 className={HEADING}>Category</h2>
          <CategoryFilter
            nodes={tree}
            renderItem={({ id, name, handle }) => {
              // A category page is fixed to its category, so these are links
              if (scope?.categoryId) {
                return (
                  <Link
                    href={`/${countryCode}/categories/${handle}`}
                    className="block font-medium text-mute transition-colors hover:text-ink"
                  >
                    {name}
                  </Link>
                );
              }
              const isActive = id === category?.id;
              return (
                <button
                  aria-pressed={isActive}
                  onClick={() =>
                    setFilters({ category: isActive ? null : handle })
                  }
                  className={`hover:text-ink transition-colors text-left w-full font-medium cursor-pointer ${
                    isActive
                      ? "text-ink underline underline-offset-4 decoration-2"
                      : "text-mute"
                  }`}
                >
                  {name}
                </button>
              );
            }}
          />
        </section>
      )}

      <section>
        <h2 className={HEADING}>
          Price{region ? ` (${region.currency_code.toUpperCase()})` : ""}
        </h2>
        <form
          key={`${minPrice}-${maxPrice}`}
          onSubmit={handlePriceSubmit}
          className="flex items-center gap-2"
        >
          <Input
            type="number"
            name="min"
            min={0}
            step="any"
            placeholder="Min"
            aria-label="Minimum price"
            defaultValue={minPrice ?? ""}
          />
          <Input
            type="number"
            name="max"
            min={0}
            step="any"
            placeholder="Max"
            aria-label="Maximum price"
            defaultValue={maxPrice ?? ""}
          />
          <Button type="submit" variant="outline" className="rounded-full">
            Apply
          </Button>
        </form>
      </section>

      <ChoiceFilter
        title="Brand"
        choices={availableBrands}
        selected={brands}
        onChange={(brand) => setFilters({ brand })}
      />
      <ChoiceFilter
        title="Colour"
        choices={availableColors}
        selected={colors}
        onChange={(color) => setFilters({ color })}
      />
      <ChoiceFilter
        title="Size"
        choices={availableSizes}
        selected={sizes}
        onChange={(size) => setFilters({ size })}
      />

      {ratingChoices.length > 0 && (
        <section>
          <h2 className={HEADING}>Rating</h2>
          <div className="flex flex-wrap gap-2">
            {ratingChoices.map((stars) => {
              const isActive = stars === rating;
              return (
                <Button
                  key={stars}
                  variant={isActive ? "default" : "outline"}
                  aria-pressed={isActive}
                  className="rounded-full"
                  onClick={() =>
                    setFilters({ rating: isActive ? null : stars })
                  }
                >
                  {getRatingLabel(stars)}
                </Button>
              );
            })}
          </div>
        </section>
      )}

      <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
        <Checkbox
          checked={inStock}
          onCheckedChange={(checked) => setFilters({ inStock: checked === true })}
        />
        In stock only
      </label>
    </div>
  );
}

interface ChoiceFilterProps {
  title: string;
  choices: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

/** A filter where several values can be chosen. Hidden without any values. */
function ChoiceFilter({
  title,
  choices,
  selected,
  onChange,
}: ChoiceFilterProps) {
  // Keeps a selected value visible when no loaded product has it
  const allChoices = [...new Set([...choices, ...selected])];
  if (allChoices.length === 0) return null;

  return (
    <section>
      <h2 className={HEADING}>{title}</h2>
      <div className="flex flex-wrap gap-2">
        {allChoices.map((choice) => {
          const isActive = selected.includes(choice);
          return (
            <Button
              key={choice}
              variant={isActive ? "default" : "outline"}
              aria-pressed={isActive}
              className="min-w-11 max-w-full rounded-full"
              onClick={() =>
                onChange(
                  isActive
                    ? selected.filter((s) => s !== choice)
                    : [...selected, choice],
                )
              }
            >
              <span className="truncate">{choice}</span>
            </Button>
          );
        })}
      </div>
    </section>
  );
}

interface CategoryFilterProps {
  nodes: CategoryNode[];
  renderItem: (category: CategoryNode["category"]) => React.ReactNode;
}

/** Categories with their sub-categories indented below them. */
function CategoryFilter({ nodes, renderItem }: CategoryFilterProps) {
  return (
    <ul className="space-y-3 text-xs">
      {nodes.map(({ category, children }) => (
        <li key={category.id}>
          {renderItem(category)}
          {children.length > 0 && (
            <div className="mt-3 pl-4">
              <CategoryFilter nodes={children} renderItem={renderItem} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
