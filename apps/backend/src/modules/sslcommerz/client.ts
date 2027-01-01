import { createHash } from "node:crypto";
import { MedusaError } from "@medusajs/framework/utils";

export type SslcommerzOptions = {
  store_id: string;
  store_password: string;
  sandbox: boolean;
  /** Address of a fake gateway for tests. Ignored in production. */
  base_url?: string;
};

/** Limits of SSLCommerz for one payment, in BDT */
export const MIN_AMOUNT = 10;
export const MAX_AMOUNT = 500_000;

/** A transaction as the gateway reports it */
type GatewayTransaction = {
  status?: string;
  tran_id?: string;
  val_id?: string;
  bank_tran_id?: string;
  amount?: string;
  currency?: string;
  currency_type?: string;
  currency_amount?: string;
  card_type?: string;
  risk_level?: string;
};

export type ConfirmedPayment = {
  val_id: string;
  bank_tran_id: string;
  /** What the gateway collected, in BDT. This is what a full refund returns. */
  paid_amount: number;
  method: string | null;
  is_risky: boolean;
  /** False when the amount or currency isn't what we asked for */
  matches: boolean;
};

export type PaymentLookup =
  | { status: "paid"; payment: ConfirmedPayment }
  | { status: "pending" | "failed" | "unknown" };

const REFUND_UNKNOWN =
  "SSLCommerz didn't confirm the refund, so it may or may not have been made. Check this transaction in the SSLCommerz panel before you try again.";

const isPaid = ({ status }: GatewayTransaction) => status === "VALID" || status === "VALIDATED";

export const formatAmount = (amount: number) => amount.toFixed(2);

const isSameAmount = (a: unknown, b: number) => Math.round(Number(a) * 100) === Math.round(b * 100);

/** SSLCommerz API v4, https://developer.sslcommerz.com/doc/v4/ */
export class SslcommerzClient {
  private readonly baseUrl: string;

  constructor(private readonly options: SslcommerzOptions) {
    const live = options.sandbox
      ? "https://sandbox.sslcommerz.com"
      : "https://securepay.sslcommerz.com";
    this.baseUrl = (process.env.NODE_ENV !== "production" && options.base_url) || live;
  }

  /** Opens a payment page and returns its address */
  async createSession(fields: Record<string, string>) {
    const response = await this.request<{ status?: string; GatewayPageURL?: string; failedreason?: string }>(
      "/gwprocess/v4/api.php",
      { method: "POST", body: new URLSearchParams({ ...fields, ...this.credentials() }) }
    );
    if (response.status !== "SUCCESS" || !response.GatewayPageURL) {
      throw new Error(`SSLCommerz refused the payment: ${response.failedreason || "no reason given"}`);
    }
    return response.GatewayPageURL;
  }

  /**
   * Asks the gateway whether our transaction was paid. `val_id` may come from the browser: it is
   * only a hint, because the answer has to be about `tran_id`.
   */
  async findPayment(
    tran_id: string,
    amount: number,
    val_id?: string | null
  ): Promise<PaymentLookup> {
    const hinted = val_id ? await this.validate(tran_id, amount, val_id) : null;
    if (hinted) return { status: "paid", payment: hinted };

    const { element } = await this.get<{ element?: GatewayTransaction[] }>(
      "/validator/api/merchantTransIDvalidationAPI.php",
      { tran_id }
    );
    const transactions = (Array.isArray(element) ? element : []).filter(
      (transaction) => transaction.tran_id === tran_id
    );
    for (const transaction of transactions.filter(isPaid)) {
      const payment =
        transaction.val_id && (await this.validate(tran_id, amount, transaction.val_id));
      if (payment) return { status: "paid", payment };
    }

    if (!transactions.length) return { status: "unknown" };
    // A paid one that couldn't be validated is still open
    const isOpen = transactions.some(
      (transaction) => isPaid(transaction) || transaction.status === "PENDING"
    );
    return { status: isOpen ? "pending" : "failed" };
  }

  /**
   * Refunds are processed later by the gateway; this returns once it accepted the request.
   * Trying again after a lost answer sends the same refund ID, and SSLCommerz answers "processing"
   * for a refund it has already. Only earlier refunds of the same amount change the ID: a refund of
   * another amount in between must not turn a retry into a second refund.
   */
  async refund({
    bank_tran_id,
    amount,
    known_refs = [],
    equal_refunds = 0,
  }: {
    bank_tran_id: string;
    amount: number;
    /** References of the earlier refunds of this payment */
    known_refs?: string[];
    /** How many of them were for this amount */
    equal_refunds?: number;
  }) {
    // SSLCommerz allows 30 characters
    const refund_id = createHash("sha256")
      .update(`${bank_tran_id}:${equal_refunds}:${formatAmount(amount)}`)
      .digest("hex")
      .slice(0, 30);
    let response: { status?: string; refund_ref_id?: string; errorReason?: string };
    try {
      response = await this.get("/validator/api/merchantTransIDvalidationAPI.php", {
        bank_tran_id,
        refund_trans_id: refund_id,
        refund_amount: formatAmount(amount),
        refund_remarks: "Refund by the store",
        refe_id: refund_id,
      });
    } catch {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, REFUND_UNKNOWN);
    }

    const { status, refund_ref_id, errorReason } = response;
    if (status === "failed") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `SSLCommerz refused the refund: ${errorReason || "no reason given"}`
      );
    }
    if ((status !== "success" && status !== "processing") || !refund_ref_id) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, REFUND_UNKNOWN);
    }
    // "processing" can also be about an earlier refund of the same payment
    if (known_refs.includes(refund_ref_id)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "SSLCommerz is still processing an earlier refund of this payment. Try again later."
      );
    }
    return refund_ref_id;
  }

  /** The payment behind `val_id`, or null when it isn't a paid one for our transaction */
  private async validate(
    tran_id: string,
    amount: number,
    val_id: string
  ): Promise<ConfirmedPayment | null> {
    const transaction = await this.get<GatewayTransaction>(
      "/validator/api/validationserverAPI.php",
      { val_id }
    );
    if (!isPaid(transaction) || transaction.tran_id !== tran_id || !transaction.bank_tran_id) {
      return null;
    }
    return {
      val_id,
      bank_tran_id: transaction.bank_tran_id,
      paid_amount: Number(transaction.amount),
      method: transaction.card_type || null,
      // Anything but a clear "safe" is checked by a person
      is_risky: String(transaction.risk_level) !== "0",
      matches:
        transaction.currency_type === "BDT" &&
        transaction.currency === "BDT" &&
        isSameAmount(transaction.currency_amount, amount) &&
        isSameAmount(transaction.amount, amount),
    };
  }

  private credentials() {
    return { store_id: this.options.store_id, store_passwd: this.options.store_password };
  }

  private async get<T extends object>(path: string, query: Record<string, string>) {
    const params = new URLSearchParams({ ...query, ...this.credentials(), v: "1", format: "json" });
    const response = await this.request<T & { APIConnect?: string }>(`${path}?${params}`);
    // Without this, a wrong password would look like "not paid"
    if (response.APIConnect && response.APIConnect !== "DONE") {
      throw new Error(`SSLCommerz refused the request: ${response.APIConnect}`);
    }
    return response;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`SSLCommerz answered with status ${response.status}`);
    return (await response.json()) as T;
  }
}
