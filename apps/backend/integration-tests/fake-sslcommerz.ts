import { createServer, IncomingMessage, Server } from "http";

type Transaction = {
  tran_id: string;
  val_id: string;
  bank_tran_id: string;
  status: string;
  amount: string;
  currency: string;
  currency_type: string;
  currency_amount: string;
  card_type: string;
  risk_level: string;
};

/** A local payment gateway with the parts of the SSLCommerz v4 API we use. */
export class FakeSslcommerz {
  /** Payment pages that were opened */
  sessions: Record<string, string>[] = [];
  transactions: Transaction[] = [];
  refunds: { refund_trans_id: string; refund_amount: string; refund_ref_id: string }[] = [];
  refundAnswer: "success" | "failed" | "timeout" = "success";
  isDown = false;
  private server: Server;

  start(port: number) {
    this.server = createServer(async (req, res) => {
      const { pathname, searchParams } = new URL(req.url!, "http://localhost");
      const send = (body: object) => {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(body));
      };
      if (this.isDown) {
        res.statusCode = 503;
        return res.end();
      }
      const query =
        req.method === "POST"
          ? Object.fromEntries(new URLSearchParams(await readBody(req)))
          : Object.fromEntries(searchParams);
      if (query.store_id !== "teststore" || query.store_passwd !== "secret") {
        return send({ APIConnect: "FAILED", status: "FAILED" });
      }

      if (pathname === "/gwprocess/v4/api.php") {
        this.sessions.push(query);
        return send({ status: "SUCCESS", GatewayPageURL: `http://gateway.test/${query.tran_id}` });
      }
      if (pathname === "/validator/api/validationserverAPI.php") {
        const found = this.transactions.find(({ val_id }) => val_id === query.val_id);
        return send(found ?? { status: "INVALID_TRANSACTION", APIConnect: "DONE" });
      }
      if (query.bank_tran_id) {
        if (this.refundAnswer === "failed") {
          return send({ APIConnect: "DONE", status: "failed", errorReason: "Low balance" });
        }
        const earlier = this.refunds.find((r) => r.refund_trans_id === query.refund_trans_id);
        if (earlier) return send({ APIConnect: "DONE", status: "processing", ...earlier });
        const refund = {
          refund_trans_id: query.refund_trans_id,
          refund_amount: query.refund_amount,
          refund_ref_id: `ref-${this.refunds.length + 1}`,
        };
        this.refunds.push(refund);
        // The refund is made, but the store never hears about it
        if (this.refundAnswer === "timeout") return res.destroy();
        return send({ APIConnect: "DONE", status: "success", ...refund });
      }
      const element = this.transactions.filter(({ tran_id }) => tran_id === query.tran_id);
      return send({ APIConnect: "DONE", no_of_trans_found: element.length, element });
    });
    return new Promise<void>((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(port, "127.0.0.1", resolve);
    });
  }

  stop() {
    return new Promise((resolve) => this.server.close(resolve));
  }

  reset() {
    this.sessions = [];
    this.transactions = [];
    this.refunds = [];
    this.refundAnswer = "success";
    this.isDown = false;
  }

  /** The customer pays what the payment page asked for, unless told otherwise */
  pay(tran_id: string, overrides: Partial<Transaction> = {}) {
    const { total_amount } = this.sessions.find((session) => session.tran_id === tran_id)!;
    const transaction: Transaction = {
      tran_id,
      val_id: `val-${this.transactions.length + 1}-${tran_id}`,
      bank_tran_id: `bank-${this.transactions.length + 1}-${tran_id}`,
      status: "VALID",
      amount: total_amount,
      currency: "BDT",
      currency_type: "BDT",
      currency_amount: total_amount,
      card_type: "BKASH-BKash",
      risk_level: "0",
      ...overrides,
    };
    this.transactions.push(transaction);
    return transaction;
  }
}

const readBody = async (req: IncomingMessage) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body;
};
