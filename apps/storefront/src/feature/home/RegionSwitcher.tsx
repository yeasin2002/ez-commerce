"use client";

import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { updateRegion } from "@lib/data/cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { useRegions } from "@lib/hooks/api/use-regions";
import { useQueryClient } from "@tanstack/react-query";
import { unstable_rethrow, useParams, usePathname } from "next/navigation";
import { useState, useTransition } from "react";

export function RegionSwitcher() {
  const pathname = usePathname();
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";
  const queryClient = useQueryClient();
  const { data: regions } = useRegions();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const countries = (regions ?? [])
    .flatMap((region) =>
      (region.countries ?? []).map((country) => ({
        code: country.iso_2 ?? "",
        label: `${country.display_name} (${region.currency_code.toUpperCase()})`,
      })),
    )
    .sort((a, b) => a.label.localeCompare(b.label));

  const handleChange = (newCountry: string) => {
    // Prices in the URL are in the old currency
    const search = new URLSearchParams(window.location.search);
    search.delete("minPrice");
    search.delete("maxPrice");
    const path = pathname.split("/").slice(2).join("/");

    setError("");
    startTransition(async () => {
      try {
        await updateRegion(
          newCountry,
          `${path ? `/${path}` : ""}${search.size ? `?${search}` : ""}`,
        );
      } catch (e) {
        // A successful switch ends in a redirect, which Next.js must handle
        unstable_rethrow(e);
        setError(
          "Couldn't switch country. An item in your cart may not be sold there. Your cart was not changed.",
        );
      } finally {
        queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      }
    });
  };

  if (countries.length === 0) return null;

  return (
    <div className="flex flex-col gap-1 normal-case tracking-normal">
      <NativeSelect
        size="sm"
        aria-label="Country and currency"
        value={countryCode.toLowerCase()}
        disabled={isPending}
        onChange={(e) => handleChange(e.target.value)}
      >
        {countries.map((country) => (
          <NativeSelectOption key={country.code} value={country.code}>
            {country.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {error && (
        <p role="alert" className="max-w-xs text-xs text-sale">
          {error}
        </p>
      )}
    </div>
  );
}
