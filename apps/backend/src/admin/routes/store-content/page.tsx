import { defineRouteConfig } from "@medusajs/admin-sdk";
import { PencilSquare } from "@medusajs/icons";
import { Button, Container, Heading, Text } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import type { StoreContent } from "../../../utils/store-content";
import { StoreContentSection } from "../../components/store-content-section";
import { fetchAdmin } from "../../lib/client";
import { SECTION_FORMS } from "../../lib/store-content-form";

type StoreContentResponse = { store_content: StoreContent; edited: string[] };

const StoreContentPage = () => {
  // Always starts from the server's version and never replaces text while someone is typing
  const { data, isError, refetch } = useQuery({
    queryKey: ["store-content"],
    queryFn: () => fetchAdmin<StoreContentResponse>("/admin/store-content"),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="flex flex-col gap-3">
      <Container className="px-6 py-4">
        <Heading level="h1">Store content</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Store details and the texts and pictures of the homepage. Every section is saved on its
          own.
        </Text>
      </Container>

      {data ? (
        SECTION_FORMS.map((form) => (
          <StoreContentSection
            key={form.section}
            form={form}
            initialValue={data.store_content[form.section]}
            initiallyEdited={data.edited.includes(form.section)}
          />
        ))
      ) : (
        <Container className="flex h-32 items-center justify-center gap-2 text-ui-fg-subtle">
          {isError ? (
            <div role="alert" className="flex items-center gap-2 text-ui-fg-error">
              Failed to load the store content.
              <Button size="small" variant="secondary" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          ) : (
            "Loading store content..."
          )}
        </Container>
      )}
    </div>
  );
};

export const config = defineRouteConfig({
  label: "Store content",
  icon: PencilSquare,
  rank: 4,
});

export default StoreContentPage;
