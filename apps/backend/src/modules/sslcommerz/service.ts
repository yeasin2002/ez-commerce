import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types";
import {
  AbstractPaymentProvider,
  BigNumber,
  MedusaError,
  PaymentActions,
} from "@medusajs/framework/utils";
import { formatAmount, MAX_AMOUNT, MIN_AMOUNT, SslcommerzClient, SslcommerzOptions } from "./client";
import { belongsToSession } from "./transaction-id";

/** What we keep on the Medusa payment session and payment */
type PaymentData = {
  amount: number;
  /** Set by confirmOnlinePaymentWorkflow once the gateway reports a payment */
  tran_id: string | null;
  val_id: string | null;
  bank_tran_id?: string;
  paid_amount?: number;
  method?: string | null;
  /** The gateway has the money, but a person must check the payment before we capture it */
  held?: boolean;
  refund_refs?: string[];
  /** The amount of each refund in refund_refs */
  refund_amounts?: string[];
};

const toNumber = (amount: InitiatePaymentInput["amount"]) => new BigNumber(amount).numeric;

class SslcommerzPaymentProviderService extends AbstractPaymentProvider<SslcommerzOptions> {
  static identifier = "sslcommerz";

  protected readonly client_: SslcommerzClient;
  /** When each refund was made, by its reference */
  private readonly refundedAt_ = new Map<string, number>();

  static validateOptions(options: Partial<SslcommerzOptions>) {
    if (!options.store_password || !process.env.STOREFRONT_URL || !process.env.BACKEND_PUBLIC_URL) {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "SSLCOMMERZ_STORE_ID is set, so SSLCOMMERZ_STORE_PASSWORD, STOREFRONT_URL and BACKEND_PUBLIC_URL are needed as well"
      );
    }
  }

  constructor(container: Record<string, unknown>, options: SslcommerzOptions) {
    super(container, options);
    this.client_ = new SslcommerzClient(options);
  }

  /**
   * The payment page is opened later, by startOnlinePaymentWorkflow, so every attempt gets its own
   * transaction ID. The input data comes from the browser, so all fields we rely on are reset.
   */
  async initiatePayment({
    amount,
    currency_code,
    data,
  }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const total = toNumber(amount);
    if (currency_code.toLowerCase() !== "bdt" || total < MIN_AMOUNT || total > MAX_AMOUNT) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Online payment works for orders from BDT ${MIN_AMOUNT} to BDT ${MAX_AMOUNT.toLocaleString("en-US")}. Please choose another payment method.`
      );
    }
    return {
      id: data?.session_id as string,
      data: {
        amount: total,
        tran_id: null,
        val_id: null,
        bank_tran_id: null,
        paid_amount: null,
        method: null,
        held: null,
        refund_refs: null,
        refund_amounts: null,
      },
    };
  }

  async updatePayment({ data }: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data };
  }

  /** Medusa calls this while it creates the order. Only the gateway's own answer counts. */
  async authorizePayment({ data, context }: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const { amount, tran_id, val_id } = data as PaymentData;
    // Set by Medusa, but missing from the type
    const { session_id } = context as { session_id?: string };
    // The transaction ID contains the session's, so one payment can't pay for another cart
    if (!tran_id || !session_id || !belongsToSession(tran_id, session_id)) {
      return { status: "pending", data };
    }

    const lookup = await this.client_.findPayment(tran_id, amount, val_id);
    if (lookup.status !== "paid" || !lookup.payment.matches) return { status: "pending", data };

    const { bank_tran_id, paid_amount, method, is_risky } = lookup.payment;
    return {
      status: is_risky ? "authorized" : "captured",
      data: {
        ...data,
        bank_tran_id,
        paid_amount,
        method,
        held: is_risky,
        refund_refs: [],
        refund_amounts: [],
      },
    };
  }

  /** The gateway already has the money: capturing means that staff approved a held payment. */
  async capturePayment({ data }: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: { ...data, held: false } };
  }

  async refundPayment({ data, amount }: RefundPaymentInput): Promise<RefundPaymentOutput> {
    return { data: await this.refund_(data as PaymentData, toNumber(amount)) };
  }

  /**
   * A held payment is refunded in full. Medusa also calls this when an order fails after a payment
   * was captured, and then refunds it in a separate step.
   */
  async cancelPayment({ data }: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const payment = data as PaymentData;
    if (!payment.held || payment.refund_refs?.length) return { data };
    return { data: await this.refund_(payment, payment.paid_amount!) };
  }

  async deletePayment({ data }: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data };
  }

  async retrievePayment({ data }: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data };
  }

  async getPaymentStatus({ data }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const { bank_tran_id, held } = data as PaymentData;
    if (!bank_tran_id) return { status: "pending" };
    return { status: held ? "authorized" : "captured" };
  }

  /**
   * Medusa's own webhook route isn't used. When an order can't be created it would only log the
   * error, so notifications go to /hooks/sslcommerz/ipn, which records the payment for a refund.
   */
  async getWebhookActionAndData(): Promise<WebhookActionResult> {
    return { action: PaymentActions.NOT_SUPPORTED };
  }

  private async refund_(data: PaymentData, amount: number) {
    const refs = data.refund_refs ?? [];
    const amounts = data.refund_amounts ?? [];
    const ref = await this.client_.refund({
      bank_tran_id: data.bank_tran_id!,
      amount,
      known_refs: refs,
      equal_refunds: amounts.filter((earlier) => earlier === formatAmount(amount)).length,
    });
    // Two equal refunds at the same time share their refund ID, so the second one wasn't sent
    if ((this.refundedAt_.get(ref) ?? 0) > Date.now() - 60_000) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "The same refund of this payment was made a moment ago. To refund this amount once more, try again in a minute."
      );
    }
    this.refundedAt_.set(ref, Date.now());
    return {
      ...data,
      refund_refs: [...refs, ref],
      refund_amounts: [...amounts, formatAmount(amount)],
    };
  }
}

export default SslcommerzPaymentProviderService;
