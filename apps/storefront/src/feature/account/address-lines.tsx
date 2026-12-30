import { BD_DISTRICTS } from "@/lib/util/bd-districts";

interface AddressLinesProps {
  address: {
    first_name?: string | null;
    last_name?: string | null;
    company?: string | null;
    address_1?: string | null;
    address_2?: string | null;
    city?: string | null;
    province?: string | null;
    postal_code?: string | null;
    country_code?: string | null;
    phone?: string | null;
  };
}

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export function AddressLines({ address }: AddressLinesProps) {
  const province =
    BD_DISTRICTS.find((district) => district.code === address.province)?.name ??
    address.province;
  const cityLine = [address.city, province].filter(Boolean).join(", ");

  return (
    <div className="text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed space-y-0.5 wrap-break-word">
      <p className="font-bold text-ink dark:text-canvas">
        {[address.first_name, address.last_name].filter(Boolean).join(" ")}
      </p>
      {address.company && <p>{address.company}</p>}
      <p>{address.address_1}</p>
      {address.address_2 && <p>{address.address_2}</p>}
      <p>{[cityLine, address.postal_code].filter(Boolean).join(" ")}</p>
      {address.country_code && (
        <p>{countryNames.of(address.country_code.toUpperCase())}</p>
      )}
      {address.phone && <p className="mt-1 text-mute">{address.phone}</p>}
    </div>
  );
}
