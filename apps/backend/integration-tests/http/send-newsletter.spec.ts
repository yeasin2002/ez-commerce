import { createApiKeysWorkflow, createUserAccountWorkflow } from "@medusajs/medusa/core-flows";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import sendNewsletters from "../../src/jobs/send-newsletters";
import { FakeSmtp, ReceivedEmail } from "../fake-smtp";

jest.setTimeout(240 * 1000);

const SMTP_PORT = 25271;
const STOREFRONT = "https://shop.example.com";
const BACKEND = "https://api.example.com";

const smtp = new FakeSmtp();

medusaIntegrationTestRunner({
  env: {
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(SMTP_PORT),
    SMTP_SECURE: "false",
    SMTP_USER: "shop",
    SMTP_PASSWORD: "secret",
    EMAIL_FROM: "Test Shop <orders@example.com>",
    STOREFRONT_URL: STOREFRONT,
    BACKEND_PUBLIC_URL: BACKEND,
  },
  testSuite: ({ api, getContainer, dbConnection }) => {
    const validateStatus = () => true;
    let store: object;
    let admin: object;

    const subscribe = (email: string) => api.post("/store/newsletter", { email }, store);
    const write = async (body = "Hello") => {
      const { data } = await api.post("/admin/newsletters", { subject: "Big news", body }, admin);
      return data.newsletter.id as string;
    };
    const send = (id: string) => api.post(`/admin/newsletters/${id}/send`, {}, admin);
    const find = async (id: string) => {
      const { data } = await api.get("/admin/newsletters", admin);
      return data.newsletters.find((newsletter: { id: string }) => newsletter.id === id);
    };
    const runJob = () => sendNewsletters(getContainer());
    const skipTheWait = () =>
      dbConnection.raw(`update newsletter_delivery set updated_at = now() - interval '1 hour'`);
    const getToken = ({ text }: ReceivedEmail) =>
      text.match(/https:\/\/shop\.example\.com\/unsubscribe\?token=([\w-]+)/)![1];
    const listSubscribers = async () =>
      (await api.get("/admin/newsletter?order=asc", admin)).data.subscribers.map(
        ({ email }: { email: string }) => email
      );

    beforeAll(async () => {
      await smtp.start(SMTP_PORT);
      const container = getContainer();
      const { result: keys } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "test", type: "publishable", created_by: "" }] },
      });
      store = { headers: { "x-publishable-api-key": keys[0].token }, validateStatus };
      const credentials = { email: "admin@example.com", password: "supersecret" };
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: { authIdentityId: authIdentity!.id, userData: { email: credentials.email } },
      });
      const login = await api.post("/auth/user/emailpass", credentials);
      admin = { headers: { authorization: `Bearer ${login.data.token}` }, validateStatus };
      await subscribe("one@example.com");
      await subscribe("two@example.com");
    });
    beforeEach(() => {
      smtp.emails = [];
      smtp.rejected.clear();
    });
    afterAll(() => smtp.stop());

    it("sends to every subscriber once, also when two people press Send", async () => {
      const id = await write("First part\nsame part\n\nSecond part");
      const answers = await Promise.all([send(id), send(id)]);
      expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
      await Promise.all([runJob(), runJob()]);
      await runJob();

      expect((await send(id)).status).toBe(400);
      await runJob();
      for (const email of ["one@example.com", "two@example.com"]) {
        expect(smtp.to(email)).toHaveLength(1);
        expect(smtp.to(email)[0].subject).toBe("Big news");
        expect(smtp.to(email)[0].html).toContain("First part<br>same part</p>");
      }
      expect(await find(id)).toMatchObject({ status: "sent", total: 2, sent: 2, failed: 0 });
    });

    it("only lets signed-in staff write and send", async () => {
      const id = await write();
      for (const path of ["", `/${id}`, `/${id}/send`, `/${id}/test`]) {
        const answer = await api.post(`/admin/newsletters${path}`, {}, { validateStatus });
        expect(answer.status).toBe(401);
      }
    });

    it("shows staff text as text", async () => {
      const id = await write('<script>alert(1)</script> <a href="https://x.example">x</a>');
      await send(id);
      await runJob();
      const { html } = smtp.to("one@example.com")[0];
      expect(html).not.toContain("<script>");
      expect(html).not.toContain('<a href="https://x.example"');
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    });

    it("sends a test only to the given address and keeps the draft", async () => {
      const id = await write();
      for (let i = 0; i < 2; i++) {
        const answer = await api.post(
          `/admin/newsletters/${id}/test`,
          { email: "staff@example.com" },
          admin
        );
        expect(answer.status).toBe(200);
      }
      expect(smtp.to("staff@example.com")).toHaveLength(2);
      expect(smtp.emails).toHaveLength(2);
      expect((await find(id)).status).toBe("draft");
    });

    it("changes and deletes drafts only", async () => {
      const id = await write();
      const change = () =>
        api.post(`/admin/newsletters/${id}`, { subject: "Better news", body: "Hi" }, admin);
      expect((await change()).data.newsletter.subject).toBe("Better news");
      await send(id);
      expect((await change()).status).toBe(400);
      expect((await api.delete(`/admin/newsletters/${id}`, admin)).status).toBe(400);

      const draft = await write();
      expect((await api.delete(`/admin/newsletters/${draft}`, admin)).status).toBe(200);
      expect(await find(draft)).toBeUndefined();
    });

    it("tries a failed address again and counts it as failed after three tries", async () => {
      smtp.rejected.set("one@example.com", 0);
      const id = await write();
      await send(id);
      for (let i = 0; i < 5; i++) {
        await runJob();
        await skipTheWait();
      }
      expect(smtp.rejected.get("one@example.com")).toBe(3);
      expect(smtp.to("two@example.com")).toHaveLength(1);
      expect(await find(id)).toMatchObject({ status: "sent", sent: 1, failed: 1 });
    });

    it("unsubscribes with the link, without login, and only that address", async () => {
      await send(await write());
      await runJob();
      const [email] = smtp.to("one@example.com");
      const token = getToken(email);
      expect(Buffer.from(token, "base64url").toString("latin1")).not.toContain("one@");

      // Mail scanners open links, so opening must not change anything
      const link = `/hooks/unsubscribe?token=${token}`;
      expect(email.headers).toContain(`List-Unsubscribe: <${BACKEND}${link}>`);
      expect(email.headers).toContain("List-Unsubscribe-Post: List-Unsubscribe=One-Click");
      const opened = await api.get(link, { validateStatus, maxRedirects: 0 });
      expect(opened.headers.location).toBe(`${STOREFRONT}/unsubscribe?token=${token}`);
      expect(await listSubscribers()).toHaveLength(2);

      const changed = `${token.startsWith("A") ? "B" : "A"}${token.slice(1)}`;
      for (const wrong of [changed, "one@example.com", ""]) {
        expect((await api.post("/store/unsubscribe", { token: wrong }, store)).status).toBe(400);
      }
      expect(await listSubscribers()).toHaveLength(2);

      for (let i = 0; i < 2; i++) {
        expect((await api.post("/store/unsubscribe", { token }, store)).status).toBe(200);
      }
      expect(await listSubscribers()).toEqual(["two@example.com"]);

      smtp.emails = [];
      await send(await write());
      await runJob();
      expect(smtp.to("one@example.com")).toEqual([]);
      expect(smtp.to("two@example.com")).toHaveLength(1);

      // They can come back, and the old link still works
      await subscribe("one@example.com");
      expect(await listSubscribers()).toHaveLength(2);
      const oneClick = await api.post(link, "List-Unsubscribe=One-Click", {
        headers: { "content-type": "application/x-www-form-urlencoded" },
        validateStatus,
      });
      expect(oneClick.status).toBe(200);
      expect(await listSubscribers()).toEqual(["two@example.com"]);
    });

    it("leaves out someone who unsubscribes while it is being sent", async () => {
      const id = await write();
      await send(id);
      const { data } = await api.get("/admin/newsletter?q=one", admin);
      await api.delete(`/admin/newsletter/${data.subscribers[0].id}`, admin);
      await runJob();
      expect(smtp.to("one@example.com")).toEqual([]);
      expect(await find(id)).toMatchObject({ status: "sent", sent: 1, failed: 0 });
    });
  },
});
