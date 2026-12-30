import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Star, StarSolid } from "@medusajs/icons";
import {
  Button,
  Container,
  Heading,
  Select,
  StatusBadge,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { fetchAdmin } from "../../lib/client";

type Status = "pending" | "approved" | "rejected";

type Review = {
  id: string;
  rating: number;
  title: string | null;
  content: string;
  status: Status;
  customer_id: string;
  customer_name: string;
  order_id: string;
  updated_at: string;
  product?: { id: string; title: string } | null;
};

type ReviewsResponse = { reviews: Review[]; count: number };

const PAGE_SIZE = 20;
const STATUS_COLORS = { pending: "orange", approved: "green", rejected: "red" } as const;

const ReviewsPage = () => {
  const queryClient = useQueryClient();
  const prompt = usePrompt();
  const [status, setStatus] = useState<Status | "all">("pending");
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["reviews", status, page],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
        ...(status === "all" ? {} : { status }),
      });
      return fetchAdmin<ReviewsResponse>(`/admin/reviews?${params}`);
    },
    placeholderData: keepPreviousData,
  });
  const count = data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));

  // The last review of a page may have moved to another status
  if (data && page >= pageCount) setPage(pageCount - 1);

  const change = useMutation({
    mutationFn: ({ review, action }: { review: Review; action: "approved" | "rejected" | "delete" }) =>
      fetchAdmin(
        `/admin/reviews/${review.id}`,
        action === "delete"
          ? { method: "DELETE" }
          : {
              method: "POST",
              body: JSON.stringify({ status: action, updated_at: review.updated_at }),
            }
      ),
    onSuccess: (_, { action }) =>
      toast.success(action === "delete" ? "Review deleted" : `Review ${action}`),
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["reviews"] }),
  });

  const handleDelete = async (review: Review) => {
    const confirmed = await prompt({
      title: "Delete this review?",
      description: `The review by ${review.customer_name} will be removed for good. The customer can write a new one.`,
      confirmText: "Delete",
    });
    if (confirmed) change.mutate({ review, action: "delete" });
  };

  const renderRows = () => {
    if (!data?.reviews.length) {
      return (
        <Table.Row>
          <td colSpan={4} className="h-32 text-center text-ui-fg-subtle">
            {isLoading ? (
              "Loading reviews..."
            ) : isError ? (
              <div role="alert" className="flex items-center justify-center gap-2 text-ui-fg-error">
                Failed to load reviews.
                <Button size="small" variant="secondary" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : status === "all" ? (
              "No reviews yet."
            ) : (
              `No ${status} reviews.`
            )}
          </td>
        </Table.Row>
      );
    }
    return data.reviews.map((review) => (
      <Table.Row key={review.id} className="align-top">
        <Table.Cell className="min-w-72 max-w-xl whitespace-normal py-4">
          <Stars rating={review.rating} />
          {review.title && (
            <Text size="small" weight="plus" className="break-words">
              {review.title}
            </Text>
          )}
          <Text size="small" className="whitespace-pre-line break-words">
            {review.content}
          </Text>
        </Table.Cell>
        <Table.Cell className="min-w-48 whitespace-normal py-4">
          {review.product ? (
            <Link
              to={`/products/${review.product.id}`}
              className="text-ui-fg-interactive hover:underline"
            >
              {review.product.title}
            </Link>
          ) : (
            "Deleted product"
          )}
          <Text size="small" className="text-ui-fg-subtle">
            <Link to={`/customers/${review.customer_id}`} className="hover:underline">
              {review.customer_name}
            </Link>
            {" · "}
            <Link to={`/orders/${review.order_id}`} className="hover:underline">
              Order
            </Link>
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            {new Date(review.updated_at).toLocaleDateString()}
          </Text>
        </Table.Cell>
        <Table.Cell className="py-4">
          <StatusBadge color={STATUS_COLORS[review.status]}>
            <span className="capitalize">{review.status}</span>
          </StatusBadge>
        </Table.Cell>
        <Table.Cell className="py-4">
          <div className="flex justify-end gap-2">
            {review.status !== "approved" && (
              <Button
                size="small"
                disabled={change.isPending}
                onClick={() => change.mutate({ review, action: "approved" })}
              >
                Approve
              </Button>
            )}
            {review.status !== "rejected" && (
              <Button
                size="small"
                variant="secondary"
                disabled={change.isPending}
                onClick={() => change.mutate({ review, action: "rejected" })}
              >
                Reject
              </Button>
            )}
            <Button
              size="small"
              variant="danger"
              disabled={change.isPending}
              onClick={() => handleDelete(review)}
            >
              Delete
            </Button>
          </div>
        </Table.Cell>
      </Table.Row>
    ));
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Reviews</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Only approved reviews are shown in the store.
          </Text>
        </div>
        <Select
          size="small"
          value={status}
          onValueChange={(value) => {
            setStatus(value as Status | "all");
            setPage(0);
          }}
        >
          <Select.Trigger className="w-40" aria-label="Filter by status">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="pending">Pending</Select.Item>
            <Select.Item value="approved">Approved</Select.Item>
            <Select.Item value="rejected">Rejected</Select.Item>
            <Select.Item value="all">All</Select.Item>
          </Select.Content>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Review</Table.HeaderCell>
              <Table.HeaderCell>Product and customer</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>{renderRows()}</Table.Body>
        </Table>
      </div>

      {count > PAGE_SIZE && (
        <Table.Pagination
          count={count}
          pageSize={PAGE_SIZE}
          pageIndex={page}
          pageCount={pageCount}
          canPreviousPage={page > 0}
          canNextPage={page < pageCount - 1}
          previousPage={() => setPage(page - 1)}
          nextPage={() => setPage(page + 1)}
        />
      )}
    </Container>
  );
};

const Stars = ({ rating }: { rating: number }) => (
  <div role="img" aria-label={`${rating} out of 5 stars`} className="mb-1 flex">
    {[1, 2, 3, 4, 5].map((star) =>
      star <= rating ? (
        <StarSolid key={star} className="text-ui-tag-orange-icon" />
      ) : (
        <Star key={star} className="text-ui-fg-muted" />
      )
    )}
  </div>
);

export const config = defineRouteConfig({
  label: "Reviews",
  icon: Star,
  rank: 2,
});

export default ReviewsPage;
