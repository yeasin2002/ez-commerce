import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types";
import { Container, Heading, Text } from "@medusajs/ui";
import { getPersonalisation } from "../../utils/personalisation";

/** What to print on the items of this order. Medusa's own item list doesn't show it. */
const OrderPersonalisation = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const lines = (order.items ?? []).flatMap((item) => {
    const personalisation = getPersonalisation(item);
    return personalisation ? [{ item, personalisation }] : [];
  });
  if (!lines.length) return null;

  return (
    <Container className="divide-y p-0">
      <Heading level="h2" className="px-6 py-4">
        Personalised items
      </Heading>
      {lines.map(({ item, personalisation: { title, name, number } }) => (
        <div key={item.id} className="space-y-1 px-6 py-4">
          <Text size="small" weight="plus">
            {item.quantity} × {[item.product_title, item.variant_title].filter(Boolean).join(" - ")}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            {title}
          </Text>
          {name && (
            <Text size="small" className="whitespace-pre-wrap break-words">
              Name: <strong>{name}</strong>
            </Text>
          )}
          {number && (
            <Text size="small">
              Number: <strong>{number}</strong>
            </Text>
          )}
        </div>
      ))}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.details.before" });

export default OrderPersonalisation;
