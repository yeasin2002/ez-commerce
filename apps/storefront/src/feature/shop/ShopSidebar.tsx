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
import { SlidersHorizontal } from "lucide-react";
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

const HEADING = "mb-4 text-sm font-semibold uppercase tracking-wider";

function ShopFilters({ countryCode, scope }: ShopSidebarProps) {
  const { region } = useRegion(countryCode);
  const { filters, setFilters, categories, category, availableSizes } =
    useShopProducts(countryCode, scope);
  const { size: sizes, minPrice, maxPrice, inStock } = filters;

  // Keeps a selected size visible when no loaded product has it
  const sizeChoices = [...new Set([...availableSizes, ...sizes])];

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
      {!scope?.categoryId && categories.length > 0 && (
        <section>
          <h2 className={HEADING}>Category</h2>
          <ul className="space-y-3 text-xs">
            {categories.map((c) => {
              const isActive = c.id === category?.id;
              return (
                <li key={c.id}>
                  <button
                    aria-pressed={isActive}
                    onClick={() =>
                      setFilters({ category: isActive ? null : c.handle })
                    }
                    className={`hover:text-ink transition-colors text-left w-full font-medium cursor-pointer ${
                      isActive
                        ? "text-ink underline underline-offset-4 decoration-2"
                        : "text-mute"
                    }`}
                  >
                    {c.name}
                  </button>
                </li>
              );
            })}
          </ul>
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

      {sizeChoices.length > 0 && (
        <section>
          <h2 className={HEADING}>Size</h2>
          <div className="flex flex-wrap gap-2">
            {sizeChoices.map((size) => {
              const isActive = sizes.includes(size);
              return (
                <Button
                  key={size}
                  variant={isActive ? "default" : "outline"}
                  aria-pressed={isActive}
                  className="min-w-11 rounded-full"
                  onClick={() =>
                    setFilters({
                      size: isActive
                        ? sizes.filter((s) => s !== size)
                        : [...sizes, size],
                    })
                  }
                >
                  {size}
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
