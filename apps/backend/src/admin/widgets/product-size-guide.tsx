import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types";
import { Container, Heading, Select, Text, toast } from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SizeGuide } from "../../utils/size-guides";
import { fetchAdmin } from "../lib/client";

const BY_CATEGORY = "by-category";

const ProductSizeGuide = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient();
  const { data, isError } = useQuery({
    queryKey: ["size-guides"],
    queryFn: () => fetchAdmin<{ size_guides: SizeGuide[] }>("/admin/size-guides"),
  });

  const choose = useMutation({
    mutationFn: (value: string) =>
      fetchAdmin(`/admin/products/${product.id}`, {
        method: "POST",
        // Medusa merges metadata, and an empty text removes the key
        body: JSON.stringify({
          metadata: { size_guide_id: value === BY_CATEGORY ? "" : value },
        }),
      }),
    onSuccess: () => toast.success("Size guide saved"),
    onError: (error) => toast.error("Size guide not saved", { description: error.message }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["products"] }),
  });

  const guides = data?.size_guides ?? [];
  const chosen = choose.isPending ? choose.variables : product.metadata?.size_guide_id;
  const value = guides.find(({ id }) => id === chosen)?.id ?? BY_CATEGORY;

  return (
    <Container className="space-y-3 px-6 py-4">
      <Heading level="h2">Size guide</Heading>
      {isError ? (
        <Text size="small" role="alert">
          Failed to load the size guides.
        </Text>
      ) : (
        <Select
          value={value}
          onValueChange={(next) => choose.mutate(next)}
          disabled={!data || choose.isPending}
        >
          <Select.Trigger aria-label="Size guide">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={BY_CATEGORY}>The guide of its category</Select.Item>
            {guides.map(({ id, title }) => (
              <Select.Item key={id} value={id}>
                {title}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "product.details.side.after" });

export default ProductSizeGuide;
