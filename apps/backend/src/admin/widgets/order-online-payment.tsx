import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types";
import { Alert, Container, Heading, StatusBadge, Text } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchAdmin } from "../lib/client";
import { formatTaka, OnlinePaymentsResponse, PAYMENT_STATUS, TEST_MODE_WARNING } from "../lib/online-payment";

const OrderOnlinePayment = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const { data } = useQuery({
    // The payment changes together with the order
    queryKey: ["online-payments", "order", order.id, order.status, order.payment_status],
    queryFn: () =>
      fetchAdmin<OnlinePaymentsResponse>(`/admin/online-payments?order_id=${order.id}`),
  });
  const payment = data?.online_payments[0];
  // Orders paid in cash have no online payment
  if (!payment) return null;

  const isHeld = payment.status === "completed" && order.payment_status === "authorized";
  const { label, color } = isHeld
    ? ({ label: "Held for review", color: "orange" } as const)
    : PAYMENT_STATUS[payment.status];

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <Heading level="h2">Online payment</Heading>
        <StatusBadge color={color}>{label}</StatusBadge>
      </div>
      {data.is_test_mode && (
        <div className="px-6 py-4">
          <Alert variant="warning">{TEST_MODE_WARNING}</Alert>
        </div>
      )}
      {(isHeld || payment.status === "needs_refund") && (
        <Text size="small" className="px-6 py-4">
          {isHeld ? (
            "SSLCommerz marked this payment as risky. Check it in the SSLCommerz panel. Then capture the payment to accept it, or cancel the order to send the money back."
          ) : (
            <>
              {payment.issue}{" "}
              <Link to="/online-payments" className="text-ui-fg-interactive hover:underline">
                Refund it under Online payments
              </Link>
            </>
          )}
        </Text>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 px-6 py-4 text-ui-fg-subtle">
        <Row label="Amount" value={formatTaka(payment.paid_amount ?? payment.amount)} />
        <Row label="Method" value={payment.method} />
        <Row label="Transaction ID" value={payment.tran_id} />
        <Row label="Bank transaction ID" value={payment.bank_tran_id} />
        <Row label="Refund reference" value={payment.refund_ref} />
      </dl>
    </Container>
  );
};

const Row = ({ label, value }: { label: string; value: string | null }) =>
  value && (
    <>
      <dt className="txt-compact-small-plus">{label}</dt>
      <dd className="txt-compact-small break-all">{value}</dd>
    </>
  );

export const config = defineWidgetConfig({ zone: "order.details.side.after" });

export default OrderOnlinePayment;
