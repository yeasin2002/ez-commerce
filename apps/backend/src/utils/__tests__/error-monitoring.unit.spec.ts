import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";
import { reportingErrorHandler, startErrorMonitoring } from "../error-monitoring";
import { scrub } from "../scrub-report";

const respond = (error: unknown) => {
  const res: any = { status: (code: number) => ((res.statusCode = code), res), json: () => res };
  const logger = { error: () => {}, info: () => {}, warn: () => {} };
  const req: any = {
    method: "POST",
    route: { path: "/store/carts/:id" },
    scope: { resolve: () => logger },
  };
  reportingErrorHandler(error, req, res, () => {});
  return res.statusCode as number;
};

describe("scrub", () => {
  it("removes personal data and keeps the rest", () => {
    const token = "eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl";
    expect(
      scrub({
        message: `buyer+1@example.com called +880 1711-000111 with ${token}`,
        request: { url: "https://shop.example.com/bd/forgot-password?token=abc" },
        breadcrumbs: [{ data: { to: "/login/google?code=4/abc&state=1" } }],
        tags: { order: "order_01JGABC", amount: "1500" },
        timestamp: 1798745000,
      })
    ).toEqual({
      message: "[email] called [phone] with [token]",
      request: { url: "https://shop.example.com/bd/forgot-password" },
      breadcrumbs: [{ data: { to: "/login/google" } }],
      tags: { order: "order_01JGABC", amount: "1500" },
      timestamp: 1798745000,
    });
  });
});

describe("error monitoring", () => {
  it("answers normally and loads nothing without SENTRY_DSN", () => {
    process.env.SENTRY_DSN = "";
    startErrorMonitoring();
    expect(respond(new Error("broken"))).toBe(500);
  });

  it("reports server errors only, without personal data", async () => {
    const reports: string[] = [];
    const sentry = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => {
        const body = Buffer.concat(chunks);
        reports.push((req.headers["content-encoding"] === "gzip" ? gunzipSync(body) : body).toString());
        res.end("{}");
      });
    });
    await new Promise<void>((resolve) => sentry.listen(0, "127.0.0.1", resolve));
    process.env.SENTRY_DSN = `http://key@127.0.0.1:${(sentry.address() as { port: number }).port}/1`;
    startErrorMonitoring();

    const { MedusaError } = require("@medusajs/framework/utils");
    expect(respond(new MedusaError("not_found", "no such cart"))).toBe(404);
    expect(respond(new Error("Mailing buyer@example.com at 01711000111 failed"))).toBe(500);
    await require("@sentry/node").flush(5000);
    sentry.close();

    const sent = reports.join("\n");
    expect(sent).toContain("Mailing [email] at [phone] failed");
    expect(sent).toContain("/store/carts/:id");
    expect(sent.match(/"exception":/g)).toHaveLength(1);
    expect(sent).not.toContain("buyer@example.com");
    expect(sent).not.toContain(require("node:os").hostname());
  });
});
