import { defineRouteConfig } from "@medusajs/admin-sdk";
import { ListBullet, Plus } from "@medusajs/icons";
import {
  Button,
  Checkbox,
  Container,
  Heading,
  Input,
  Label,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { type SizeGuide, sizeGuidesSchema } from "../../../utils/size-guides";
import { fetchAdmin } from "../../lib/client";

type SizeGuidesResponse = { size_guides: SizeGuide[] };
type Category = { id: string; name: string; parent_category_id: string | null };
/** The table is typed as text: one line for each row, with a comma or a tab between columns */
type Draft = Omit<SizeGuide, "id" | "rows"> & { id?: string; chart: string };

const toDraft = ({ rows, ...guide }: SizeGuide): Draft => ({
  ...guide,
  // A pasted cell can hold a comma itself
  chart: rows
    .map((row) => row.join(row.some((cell) => cell.includes(",")) ? "\t" : ", "))
    .join("\n"),
});
const toRows = (chart: string) =>
  chart
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => line.split(line.includes("\t") ? "\t" : ",").map((cell) => cell.trim()));

const SizeGuidesForm = ({
  initialGuides,
  categories,
}: {
  initialGuides: SizeGuide[];
  categories: Category[];
}) => {
  const [guides, setGuides] = useState(() => initialGuides.map(toDraft));

  const save = useMutation({
    mutationFn: (body: unknown) =>
      fetchAdmin<SizeGuidesResponse>("/admin/size-guides", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: ({ size_guides }) => {
      setGuides(size_guides.map(toDraft));
      toast.success("Size guides saved", {
        description: "The store shows them within a minute or two.",
      });
    },
    onError: (error) => toast.error("Size guides not saved", { description: error.message }),
  });

  const change = (index: number, update: Partial<Draft>) =>
    setGuides(guides.map((guide, i) => (i === index ? { ...guide, ...update } : guide)));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = sizeGuidesSchema.safeParse({
      size_guides: guides.map(({ chart, ...guide }) => ({ ...guide, rows: toRows(chart) })),
    });
    if (result.success) {
      save.mutate(result.data);
      return;
    }
    const { path, message } = result.error.issues[0];
    const index = Number(path[1]);
    toast.error("Size guides not saved", {
      description: `${guides[index]?.title || `Guide ${index + 1}`}: ${message}`,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {guides.map((guide, index) => (
        <Container key={guide.id ?? `new-${index}`} className="space-y-4 px-6 py-4">
          <div className="space-y-1">
            <Label size="small" htmlFor={`title-${index}`}>
              Name
            </Label>
            <Input
              id={`title-${index}`}
              value={guide.title}
              placeholder="Shirt sizes"
              onChange={(event) => change(index, { title: event.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label size="small" htmlFor={`chart-${index}`}>
              Sizes
            </Label>
            <Text size="xsmall" className="text-ui-fg-subtle">
              One line for each row, with commas between the columns. The first line holds the
              column names. You can also paste cells from a spreadsheet.
            </Text>
            <Textarea
              id={`chart-${index}`}
              rows={6}
              value={guide.chart}
              placeholder={"Size, Chest, Length\nM, 38 in, 28 in\nL, 40 in, 29 in"}
              onChange={(event) => change(index, { chart: event.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label size="small" htmlFor={`text-${index}`}>
              How to measure (optional)
            </Label>
            <Textarea
              id={`text-${index}`}
              rows={3}
              value={guide.text}
              onChange={(event) => change(index, { text: event.target.value })}
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-ui-fg-base text-sm font-medium">Categories</legend>
            <Text size="xsmall" className="text-ui-fg-subtle">
              Shown on every product of these categories and their sub-categories that has a size
              option. On a product&apos;s own page you can choose another guide.
            </Text>
            <div className="flex max-h-48 flex-wrap gap-x-6 gap-y-2 overflow-y-auto">
              {categories.map(({ id, name, parent_category_id }) => {
                const parent = categories.find((category) => category.id === parent_category_id);
                return (
                  <div key={id} className="flex items-center gap-2">
                    <Checkbox
                      id={`category-${index}-${id}`}
                      checked={guide.category_ids.includes(id)}
                      onCheckedChange={(checked) =>
                        change(index, {
                          category_ids: checked
                            ? [...guide.category_ids, id]
                            : guide.category_ids.filter((other) => other !== id),
                        })
                      }
                    />
                    <Label size="small" htmlFor={`category-${index}-${id}`}>
                      {parent ? `${parent.name} / ${name}` : name}
                    </Label>
                  </div>
                );
              })}
            </div>
          </fieldset>
          <Button
            type="button"
            size="small"
            variant="danger"
            onClick={() => setGuides(guides.filter((_, i) => i !== index))}
          >
            Remove
          </Button>
        </Container>
      ))}

      <Container className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
        <Button
          type="button"
          size="small"
          variant="secondary"
          onClick={() =>
            setGuides([...guides, { title: "", text: "", chart: "", category_ids: [] }])
          }
        >
          <Plus /> Add size guide
        </Button>
        <Button type="submit" size="small" isLoading={save.isPending}>
          Save all
        </Button>
      </Container>
    </form>
  );
};

const SizeGuidesPage = () => {
  // Always starts from the server's version and never replaces text while someone is typing
  const { data, isError, refetch } = useQuery({
    queryKey: ["size-guides", "page"],
    queryFn: async () => {
      const [{ size_guides }, { product_categories }] = await Promise.all([
        fetchAdmin<SizeGuidesResponse>("/admin/size-guides"),
        fetchAdmin<{ product_categories: Category[] }>(
          "/admin/product-categories?limit=1000&fields=id,name,parent_category_id"
        ),
      ]);
      return { size_guides, product_categories };
    },
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="flex flex-col gap-3">
      <Container className="px-6 py-4">
        <Heading level="h1">Size guides</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Size tables that shoppers can open on the product page. One guide can serve many
          products.
        </Text>
      </Container>

      {data ? (
        <SizeGuidesForm initialGuides={data.size_guides} categories={data.product_categories} />
      ) : (
        <Container className="flex h-32 items-center justify-center gap-2 text-ui-fg-subtle">
          {isError ? (
            <div role="alert" className="flex items-center gap-2 text-ui-fg-error">
              Failed to load the size guides.
              <Button size="small" variant="secondary" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          ) : (
            "Loading size guides..."
          )}
        </Container>
      )}
    </div>
  );
};

export const config = defineRouteConfig({
  label: "Size guides",
  icon: ListBullet,
  rank: 5,
});

export default SizeGuidesPage;
