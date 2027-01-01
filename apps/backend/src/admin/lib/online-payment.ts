export type OnlinePayment = {
  id: string;
  tran_id: string;
  amount: number;
  status: "pending" | "paid" | "completed" | "needs_refund" | "refunded" | "expired";
  paid_amount: number | null;
  bank_tran_id: string | null;
  method: string | null;
  issue: string | null;
  order_id: string | null;
  refund_ref: string | null;
  created_at: string;
};

export type OnlinePaymentsResponse = {
  online_payments: OnlinePayment[];
  count: number;
  is_enabled: boolean;
  is_test_mode: boolean;
};

export const TEST_MODE_WARNING =
  "Test mode: SSLCommerz takes no real money. Don't send goods for these payments.";

export const PAYMENT_STATUS = {
  needs_refund: { label: "Needs a refund", color: "red" },
  paid: { label: "Paid, creating order", color: "orange" },
  completed: { label: "Paid", color: "green" },
  refunded: { label: "Refunded", color: "blue" },
  pending: { label: "Not paid yet", color: "grey" },
  expired: { label: "Never paid", color: "grey" },
} as const;

export const formatTaka = (amount: number) =>
  `BDT ${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
