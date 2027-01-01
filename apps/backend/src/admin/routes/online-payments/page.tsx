import { defineRouteConfig } from "@medusajs/admin-sdk";
import { CreditCard } from "@medusajs/icons";
import {
  Alert,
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
import {
  formatTaka,
  OnlinePayment,
  OnlinePaymentsResponse,
  PAYMENT_STATUS,
  TEST_MODE_WARNING,
} from "../../lib/online-payment";

type Status = OnlinePayment["status"];

const PAGE_SIZE = 20;

const OnlinePaymentsPage = () => {
  const queryClient = useQueryClient();
  const prompt = usePrompt();
  const [status, setStatus] = useState<Status | "all">("needs_refund");
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["online-payments", status, page],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
        ...(status === "all" ? {} : { status }),
      });
      return fetchAdmin<OnlinePaymentsResponse>(`/admin/online-payments?${params}`);
    },
    placeholderData: keepPreviousData,
  });
  const count = data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));

  // The last payment of a page may have moved to another status
  if (data && page >= pageCount) setPage(pageCount - 1);

  const refund = useMutation({
    mutationFn: ({ id, already_refunded }: { id: string; already_refunded: boolean }) =>
      fetchAdmin<{ online_payment: OnlinePayment }>(`/admin/online-payments/${id}/refund`, {
        method: "POST",
        body: JSON.stringify({ already_refunded }),
      }),
    onSuccess: ({ online_payment }, { already_refunded }) =>
      online_payment.status === "completed"
        ? toast.info("Nothing was refunded, because this payment has an order now", {
            description: "To send the money back, cancel the order.",
          })
        : toast.success(already_refunded ? "Marked as refunded" : "Refund sent to SSLCommerz"),
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["online-payments"] }),
  });

  const handleRefund = async (payment: OnlinePayment, already_refunded: boolean) => {
    const confirmed = await prompt(
      already_refunded
        ? {
            title: "Did you already send this money back?",
            description: `Only confirm this if you refunded payment ${payment.tran_id} in the SSLCommerz panel. No money is sent from here.`,
            confirmText: "Mark as refunded",
          }
        : {
            title: "Refund this payment?",
            description: `SSLCommerz sends the money of payment ${payment.tran_id} back to the customer. This can't be undone.`,
            confirmText: "Refund",
          }
    );
    if (confirmed) refund.mutate({ id: payment.id, already_refunded });
  };

  const renderRows = () => {
    if (!data?.online_payments.length) {
      return (
        <Table.Row>
          <td colSpan={4} className="h-32 text-center text-ui-fg-subtle">
            {isLoading ? (
              "Loading payments..."
            ) : isError ? (
              <div role="alert" className="flex items-center justify-center gap-2 text-ui-fg-error">
                Failed to load payments.
                <Button size="small" variant="secondary" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : data && !data.is_enabled ? (
              "Online payment is not set up."
            ) : status === "needs_refund" ? (
              "No payment needs a refund."
            ) : (
              "No payments here."
            )}
          </td>
        </Table.Row>
      );
    }
    return data.online_payments.map((payment) => (
      <Table.Row key={payment.id} className="align-top">
        <Table.Cell className="min-w-56 whitespace-normal py-4">
          <Text size="small" weight="plus" className="break-all">
            {payment.tran_id}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            {new Date(payment.created_at).toLocaleString()}
          </Text>
          {payment.order_id && (
            <Link
              to={`/orders/${payment.order_id}`}
              className="text-ui-fg-interactive hover:underline"
            >
              Order
            </Link>
          )}
        </Table.Cell>
        <Table.Cell className="py-4">
          {formatTaka(payment.paid_amount ?? payment.amount)}
          {payment.method && (
            <Text size="small" className="text-ui-fg-subtle">
              {payment.method}
            </Text>
          )}
        </Table.Cell>
        <Table.Cell className="min-w-56 max-w-md whitespace-normal py-4">
          <StatusBadge color={PAYMENT_STATUS[payment.status].color}>
            {PAYMENT_STATUS[payment.status].label}
          </StatusBadge>
          {payment.issue && (
            <Text size="small" className="mt-1 break-words text-ui-fg-subtle">
              {payment.issue}
            </Text>
          )}
        </Table.Cell>
        <Table.Cell className="py-4">
          {payment.status === "needs_refund" && (
            <div className="flex justify-end gap-2">
              <Button
                size="small"
                disabled={refund.isPending || !data.is_enabled}
                onClick={() => handleRefund(payment, false)}
              >
                Refund
              </Button>
              <Button
                size="small"
                variant="secondary"
                disabled={refund.isPending}
                onClick={() => handleRefund(payment, true)}
              >
                Already refunded
              </Button>
            </div>
          )}
        </Table.Cell>
      </Table.Row>
    ));
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Online payments</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Payments made through SSLCommerz. Send the money back when a payment has no order.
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
          <Select.Trigger className="w-48" aria-label="Filter by status">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            {Object.entries(PAYMENT_STATUS).map(([value, { label }]) => (
              <Select.Item key={value} value={value}>
                {label}
              </Select.Item>
            ))}
            <Select.Item value="all">All</Select.Item>
          </Select.Content>
        </Select>
      </div>

      {data?.is_test_mode && (
        <div className="px-6 py-4">
          <Alert variant="warning">{TEST_MODE_WARNING}</Alert>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Payment</Table.HeaderCell>
              <Table.HeaderCell>Amount</Table.HeaderCell>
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

export const config = defineRouteConfig({
  label: "Online payments",
  icon: CreditCard,
  rank: 5,
});

export default OnlinePaymentsPage;
