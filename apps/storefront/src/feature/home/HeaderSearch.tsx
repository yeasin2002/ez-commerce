"use client";

import notFound from "@/assets/not-found--image.webp";
import { cn } from "@/lib/utils";
import { useSearchSuggestions } from "@lib/hooks/api/use-search-suggestions";
import { getProductPrice } from "@lib/util/get-product-price";
import { HttpTypes } from "@medusajs/types";
import { Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useQueryState } from "nuqs";
import { useId, useState } from "react";

export function HeaderSearch({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";
  const shopPath = `/${countryCode}/shop`;
  const [query] = useQueryState("q");

  const listId = useId();
  const [typed, setTyped] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const suggestions = useSearchSuggestions(countryCode, typed);

  const products = (isOpen && suggestions) || [];
  const isListShown = products.length > 0;
  const activeIndex = products.findIndex(({ id }) => id === activeId);
  const getOptionId = (productId: string) => `${listId}-${productId}`;
  const getHref = (product: { id: string; handle?: string | null }) =>
    `${shopPath}/${product.handle || product.id}`;

  const close = () => {
    setIsOpen(false);
    setActiveId(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    close();
    const term = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    const isShop = pathname === shopPath;
    if (!term && !isShop) return;

    // Searching from the shop keeps the active filters and sorting
    const search = new URLSearchParams(isShop ? window.location.search : "");
    if (term) search.set("q", term);
    else search.delete("q");
    router.push(`${shopPath}${search.size ? `?${search}` : ""}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // These keys belong to the keyboard app while it is composing a word
    if (!isListShown || e.nativeEvent.isComposing) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      // One step past either end is the input itself, with no suggestion chosen
      const step = e.key === "ArrowDown" ? 1 : -1;
      const places = products.length + 1;
      const next = (activeIndex + 1 + step + places) % places;
      const nextId = next === 0 ? null : products[next - 1].id;
      setActiveId(nextId);
      if (nextId) {
        document
          .getElementById(getOptionId(nextId))
          ?.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      close();
      router.push(getHref(products[activeIndex]));
    } else if (e.key === "Escape") {
      // Browsers would also empty the search field
      e.preventDefault();
      close();
    }
  };

  return (
    <form
      role="search"
      action={shopPath}
      onSubmit={handleSubmit}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      className={cn(
        "relative h-10 items-center gap-2 rounded-pill bg-cloud px-4",
        className,
      )}
    >
      <button type="submit" aria-label="Search" className="cursor-pointer">
        <Search className="h-4 w-4 text-mute" />
      </button>
      <input
        // Remounts when the term in the URL changes, e.g. on Back or clear
        key={query}
        type="search"
        name="q"
        defaultValue={query ?? ""}
        onChange={(e) => {
          setTyped(e.target.value);
          setIsOpen(true);
          setActiveId(null);
        }}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isListShown}
        aria-controls={isListShown ? listId : undefined}
        aria-activedescendant={
          activeIndex >= 0 ? getOptionId(products[activeIndex].id) : undefined
        }
        aria-label="Search products"
        placeholder="Search products"
        className="w-full bg-transparent text-sm placeholder:text-mute outline-none"
      />

      <span role="status" className="sr-only">
        {isOpen && suggestions
          ? `${products.length || "No"} ${products.length === 1 ? "suggestion" : "suggestions"}`
          : ""}
      </span>

      {isListShown && (
        <div
          id={listId}
          role="listbox"
          aria-label="Suggested products"
          // Keeps the focus in the search field, so the list stays until the click
          onMouseDown={(e) => e.preventDefault()}
          className="absolute right-0 top-full z-50 mt-2 max-h-[60vh] w-full overflow-y-auto rounded-xl border border-hairline-soft bg-canvas p-2 shadow-lg md:w-96"
        >
          {products.map((product) => {
            const price = getProductPrice({
              product: product as HttpTypes.StoreProduct,
            }).cheapestPrice;
            const isOnSale =
              !!price &&
              price.original_price_number > price.calculated_price_number;

            return (
              <Link
                key={product.id}
                id={getOptionId(product.id)}
                role="option"
                aria-selected={product.id === activeId}
                tabIndex={-1}
                href={getHref(product)}
                prefetch={false}
                onClick={close}
                className={cn(
                  "flex items-center gap-3 rounded-lg p-2 hover:bg-cloud",
                  product.id === activeId && "bg-cloud",
                )}
              >
                <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-cloud">
                  <Image
                    src={product.thumbnail || notFound}
                    alt=""
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm font-medium text-ink">
                    {product.title}
                  </span>
                  {price && (
                    <span className="flex items-baseline gap-2 text-sm">
                      <span
                        className={cn(
                          "font-semibold",
                          isOnSale ? "text-sale" : "text-ink",
                        )}
                      >
                        {price.calculated_price}
                      </span>
                      {isOnSale && (
                        <span className="text-xs text-mute line-through">
                          {price.original_price}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </form>
  );
}
