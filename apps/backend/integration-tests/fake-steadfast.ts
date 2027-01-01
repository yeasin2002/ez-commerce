import { createServer, Server } from "http";

type Parcel = {
  consignment_id: number;
  tracking_code: string;
  status: string;
  invoice: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  cod_amount: number;
};

/** A local courier with the parts of the Steadfast API we use. */
export class FakeSteadfast {
  parcels: Parcel[] = [];
  mode: "ok" | "answer-lost" | "down" | "refuses" = "ok";
  private server: Server;

  start(port: number) {
    this.server = createServer(async (req, res) => {
      const send = (body: object, status = 200) => {
        res.statusCode = status;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(body));
      };
      let raw = "";
      for await (const chunk of req) raw += chunk;

      if (this.mode === "down") return send({}, 502);
      if (req.headers["api-key"] !== "key" || req.headers["secret-key"] !== "secret") {
        return send({ message: "Unauthorized" }, 401);
      }
      if (req.url === "/create_order") {
        const body = JSON.parse(raw);
        if (this.mode === "refuses") {
          return send({ status: 400, errors: { recipient_phone: ["The phone is blocked."] } }, 400);
        }
        if (this.parcels.some(({ invoice }) => invoice === body.invoice)) {
          return send({ status: 400, errors: { invoice: ["The invoice has already been taken."] } });
        }
        const consignment_id = 1000 + this.parcels.length;
        const parcel = {
          ...body,
          consignment_id,
          tracking_code: `TRK${consignment_id}`,
          status: "in_review",
        };
        this.parcels.push(parcel);
        if (this.mode === "answer-lost") return res.destroy();
        return send({ status: 200, message: "Created", consignment: parcel });
      }

      const [, by, value] = req.url!.match(/^\/status_by_(\w+)\/(.+)$/)!;
      const field = { cid: "consignment_id", invoice: "invoice", trackingcode: "tracking_code" }[by]!;
      const parcel = this.parcels.find((p) => String(p[field as keyof Parcel]) === value);
      return parcel
        ? send({ status: 200, delivery_status: parcel.status })
        : send({ status: 404, message: "Not found" }, 404);
    });
    return new Promise<void>((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(port, "127.0.0.1", resolve);
    });
  }

  stop() {
    return new Promise((resolve) => this.server.close(resolve));
  }
}
