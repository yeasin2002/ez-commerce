"use client";

import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useQueryState } from "nuqs";

export function HeaderSearch({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";
  const shopPath = `/${countryCode}/shop`;
  const [query] = useQueryState("q");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const term = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    const isShop = pathname === shopPath;
    if (!term && !isShop) return;

    // Searching from the shop keeps the active filters and sorting
    const search = new URLSearchParams(isShop ? window.location.search : "");
    if (term) search.set("q", term);
    else search.delete("q");
    router.push(`${shopPath}${search.size ? `?${search}` : ""}`);
  };

  return (
    <form
      role="search"
      action={shopPath}
      onSubmit={handleSubmit}
      className={cn(
        "h-10 items-center gap-2 rounded-pill bg-cloud px-4",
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
        aria-label="Search products"
        placeholder="Search jerseys, teams, players"
        className="w-full bg-transparent text-sm placeholder:text-mute outline-none"
      />
    </form>
  );
}
