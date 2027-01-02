import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { AdminProduct, AdminStore, DetailWidgetProps } from "@medusajs/framework/types";
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  StatusBadge,
  Switch,
  Text,
  toast,
} from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { PERSONALISATION_KEY, personalisationOptionSchema } from "../../utils/personalisation";
import { fetchAdmin } from "../lib/client";

const DEFAULTS = {
  enabled: false,
  title: "Name and number printing",
  prices: {} as Record<string, number>,
  name_max: 12,
  has_number: true,
};

const PersonalisationForm = ({ product }: { product: AdminProduct }) => {
  const queryClient = useQueryClient();
  const saved =
    personalisationOptionSchema.safeParse(product.metadata?.[PERSONALISATION_KEY]).data ?? DEFAULTS;
  const [enabled, setEnabled] = useState(saved.enabled);
  const [hasNumber, setHasNumber] = useState(saved.has_number);

  const { data, isError } = useQuery({
    queryKey: ["personalisation-currencies"],
    queryFn: () =>
      fetchAdmin<{ stores: AdminStore[] }>("/admin/stores?fields=id,*supported_currencies"),
  });
  const currencies = [...(data?.stores[0]?.supported_currencies ?? [])].sort(
    (a, b) => Number(b.is_default) - Number(a.is_default)
  );

  const save = useMutation({
    mutationFn: (option: unknown) =>
      fetchAdmin(`/admin/products/${product.id}`, {
        method: "POST",
        // Medusa keeps the other metadata of the product
        body: JSON.stringify({ metadata: { [PERSONALISATION_KEY]: option } }),
      }),
    onSuccess: () => toast.success("Personalisation saved"),
    onError: (error) => toast.error("Personalisation not saved", { description: error.message }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["products"] }),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const prices = currencies.flatMap(({ currency_code }) => {
      const price = String(form.get(`price-${currency_code}`) ?? "").trim();
      return price ? [[currency_code, Number(price)]] : [];
    });
    const result = personalisationOptionSchema.safeParse({
      enabled,
      title: form.get("title"),
      prices: Object.fromEntries(prices),
      name_max: Number(form.get("name_max")),
      has_number: hasNumber,
    });
    const problem = result.success
      ? enabled && !prices.length && "Enter a price"
      : result.error.issues[0].message;
    if (problem) {
      toast.error("Personalisation not saved", { description: problem });
      return;
    }
    save.mutate(result.data);
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <Heading level="h2">Personalisation</Heading>
        <StatusBadge color={saved.enabled ? "green" : "grey"}>
          {saved.enabled ? "On" : "Off"}
        </StatusBadge>
      </div>
      {isError ? (
        <Text size="small" role="alert" className="px-6 py-4">
          Failed to load the currencies. Please reload the page.
        </Text>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Buyers can have a name printed on this product for an extra price.
          </Text>
          <div className="flex items-center gap-2">
            <Switch id="personalisation-enabled" checked={enabled} onCheckedChange={setEnabled} />
            <Label size="small" htmlFor="personalisation-enabled">
              Offer this on the product page
            </Label>
          </div>
          <div className="space-y-1">
            <Label size="small" htmlFor="personalisation-title">
              What buyers see
            </Label>
            <Input id="personalisation-title" name="title" defaultValue={saved.title} />
          </div>
          {currencies.map(({ currency_code }) => (
            <div key={currency_code} className="space-y-1">
              <Label size="small" htmlFor={`personalisation-${currency_code}`}>
                Price for one piece ({currency_code.toUpperCase()})
              </Label>
              <Input
                id={`personalisation-${currency_code}`}
                name={`price-${currency_code}`}
                type="number"
                min={0}
                step="any"
                placeholder="Not offered"
                defaultValue={saved.prices[currency_code]}
              />
            </div>
          ))}
          <div className="space-y-1">
            <Label size="small" htmlFor="personalisation-name-max">
              Longest name, in characters
            </Label>
            <Input
              id="personalisation-name-max"
              name="name_max"
              type="number"
              min={1}
              max={40}
              defaultValue={saved.name_max}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="personalisation-has-number"
              checked={hasNumber}
              onCheckedChange={setHasNumber}
            />
            <Label size="small" htmlFor="personalisation-has-number">
              Also ask for a number (0 to 99)
            </Label>
          </div>
          <Button size="small" type="submit" isLoading={save.isPending} disabled={!data}>
            Save
          </Button>
        </form>
      )}
    </Container>
  );
};

// A new form for each product, or it would keep the values of the product shown before
const ProductPersonalisation = ({ data }: DetailWidgetProps<AdminProduct>) => (
  <PersonalisationForm key={data.id} product={data} />
);

export const config = defineWidgetConfig({ zone: "product.details.side.after" });

export default ProductPersonalisation;
