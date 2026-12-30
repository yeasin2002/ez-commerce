import { BD_DISTRICTS } from "@lib/util/bd-districts";
import { MedusaAddress } from "./schema";

// The backend sends this instead of the street and phone of guest orders.
export const MASKED = "***";

export function AddressLines({
  address,
}: {
  address: MedusaAddress | null | undefined;
}) {
  if (!address) return null;

  const district = BD_DISTRICTS.find(({ code }) => code === address.province);
  const lines = [
    [address.first_name, address.last_name].filter(Boolean).join(" "),
    address.address_1,
    address.address_2,
    [address.city, district?.name ?? address.province, address.postal_code]
      .filter(Boolean)
      .join(", "),
    address.country_code === "bd"
      ? "Bangladesh"
      : address.country_code?.toUpperCase(),
    address.phone,
  ].filter((line) => line && line !== MASKED);

  return (
    <span className="block space-y-0.5 text-xs text-ink/80 font-sans">
      {lines.map((line, index) => (
        <span key={index} className="block first:font-bold first:text-ink">
          {line}
        </span>
      ))}
    </span>
  );
}
