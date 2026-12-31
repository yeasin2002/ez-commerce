import { Modules } from "@medusajs/framework/utils";
import { createStep, createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import {
  createApiKeysWorkflow,
  createSalesChannelsWorkflow,
  createUserAccountWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { CONTACT_MODULE } from "../../src/modules/contact";
import { STORE_CONTENT_MODULE } from "../../src/modules/store_content";
import { STORE_CONTENT_DEFAULTS } from "../../src/utils/store-content";
import { createContactMessageStep } from "../../src/workflows/create-contact-message";
import { resetStoreContentStep } from "../../src/workflows/reset-store-content";
import { saveStoreContentStep } from "../../src/workflows/save-store-content";
import { updateContactMessageStep } from "../../src/workflows/update-contact-message";

jest.setTimeout(240 * 1000);

const { hero, marquee, faq } = STORE_CONTENT_DEFAULTS;
const MESSAGE = { name: "Rahim Uddin", email: "Rahim@Example.com", message: "Where is my order?" };

const failStep = createStep("fail-after-content-change", async () => {
  throw new Error("later step failed");
});

// Every change of this feature, undone when a later step fails
const failingWorkflow = createWorkflow(
  "test-content-then-fail",
  function (input: { message_id: string }) {
    saveStoreContentStep({ key: "hero", value: { ...hero, title: "Changed" } });
    saveStoreContentStep({ key: "faq", value: faq }).config({ name: "save-new-section" });
    resetStoreContentStep({ key: "marquee" });
    updateContactMessageStep({ id: input.message_id, status: "resolved" });
    createContactMessageStep({ name: "New", email: "new@example.com", message: "Rolled back" });
    failStep();
    return new WorkflowResponse(undefined);
  }
);

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let adminToken: string;

    // 4xx responses are returned instead of thrown
    const config = (token?: string) => ({
      headers: {
        "x-publishable-api-key": publishableKey,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      validateStatus: () => true,
    });
    const get = (path: string, token?: string) => api.get(path, config(token));
    const post = (path: string, body: unknown = {}, token?: string) =>
      api.post(path, body, config(token));
    const del = (path: string, token?: string) => api.delete(path, config(token));
    const save = (section: string, body: unknown) =>
      post(`/admin/store-content/${section}`, body, adminToken);
    const readStore = async () => (await get("/store/store-content")).data.store_content;

    beforeEach(async () => {
      const container = getContainer();
      const {
        result: [channel],
      } = await createSalesChannelsWorkflow(container).run({
        input: { salesChannelsData: [{ name: "Web" }] },
      });
      const {
        result: [key],
      } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "Web", type: "publishable", created_by: "" }] },
      });
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: key.id, add: [channel.id] },
      });
      publishableKey = key.token;

      const credentials = { email: "admin@example.com", password: "supersecret" };
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: { authIdentityId: authIdentity!.id, userData: { email: credentials.email } },
      });
      adminToken = (await post("/auth/user/emailpass", credentials)).data.token;
    });

    it("shows the defaults of an empty database, and may be cached", async () => {
      const response = await get("/store/store-content");
      expect(response.status).toBe(200);
      expect(response.headers["cache-control"]).toBe("public, max-age=60");
      expect(response.data.store_content).toEqual(STORE_CONTENT_DEFAULTS);
    });

    it("saves one section at a time and resets it", async () => {
      const changed = { ...hero, title: "Everything", image: "https://cdn.example.com/a.png" };
      const saved = await save("hero", changed);
      expect(saved.status).toBe(200);
      expect(saved.data).toEqual({ section: "hero", value: changed });

      // The second save has fewer items, which must not be merged with the first
      await save("marquee", { items: [{ text: "One" }, { text: "Two" }] });
      await save("marquee", { items: [{ text: "Three" }] });

      const expected = {
        ...STORE_CONTENT_DEFAULTS,
        hero: changed,
        marquee: { items: [{ text: "Three" }] },
      };
      expect(await readStore()).toEqual(expected);
      const admin = await get("/admin/store-content", adminToken);
      expect(admin.data.store_content).toEqual(expected);
      expect(admin.data.edited.sort()).toEqual(["hero", "marquee"]);

      const reset = await del("/admin/store-content/hero", adminToken);
      expect(reset.data).toEqual({ section: "hero", value: hero });
      expect((await readStore()).hero).toEqual(hero);
      // Resetting twice is fine, and a reset section can be saved again
      expect((await del("/admin/store-content/hero", adminToken)).status).toBe(200);
      expect((await save("hero", changed)).status).toBe(200);
    });

    it("saves the support email where the emails look for it", async () => {
      const details = { ...STORE_CONTENT_DEFAULTS.store_details, support_email: "help@example.com" };
      expect((await save("store_details", details)).status).toBe(200);
      const [document] = await getContainer()
        .resolve(STORE_CONTENT_MODULE)
        .listStoreContents({ key: "store_details" });
      expect(document.value.support_email).toBe("help@example.com");
    });

    it("refuses bad content, unknown sections and strangers", async () => {
      const script = await save("hero", { ...hero, button_link: "javascript:alert(1)" });
      expect(script.status).toBe(400);
      expect(script.data.message).toContain("Enter a page of the store");
      expect((await save("hero", { ...hero, extra: 1 })).status).toBe(400);
      expect((await save("faq", { ...faq, items: [] })).status).toBe(400);
      expect((await save("nothing", {})).status).toBe(404);
      expect((await del("/admin/store-content/nothing", adminToken)).status).toBe(404);
      expect((await get("/admin/store-content")).status).toBe(401);
      expect((await post("/admin/store-content/hero", hero)).status).toBe(401);
      expect((await del("/admin/store-content/hero")).status).toBe(401);
      expect((await get("/admin/contact-messages")).status).toBe(401);
      expect(await readStore()).toEqual(STORE_CONTENT_DEFAULTS);
    });

    it("saves a contact message and tells the emails about it", async () => {
      const events: unknown[] = [];
      const eventBus = getContainer().resolve(Modules.EVENT_BUS);
      const listener = async ({ data }: { data: unknown }) => void events.push(data);
      eventBus.subscribe("contact.message_created", listener);

      const sent = await post("/store/contact", MESSAGE);
      expect(sent.status).toBe(200);
      expect(sent.data).toEqual({ success: true });

      const { data } = await get("/admin/contact-messages", adminToken);
      expect(data.count).toBe(1);
      expect(data.messages[0]).toMatchObject({
        ...MESSAGE,
        email: "rahim@example.com",
        status: "new",
      });
      for (let i = 0; i < 50 && !events.length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      expect(events).toEqual([{ id: data.messages[0].id }]);
      eventBus.unsubscribe("contact.message_created", listener);
    });

    it("ignores bots and refuses invalid messages", async () => {
      const bot = await post("/store/contact", {
        ...MESSAGE,
        email: "bot@example.com",
        website: "https://spam.example.com",
      });
      expect(bot.data).toEqual({ success: true });
      for (const change of [{ name: " " }, { email: "nobody" }, { message: "Short" }]) {
        const response = await post("/store/contact", {
          ...MESSAGE,
          email: "invalid@example.com",
          ...change,
        });
        expect(response.status).toBe(400);
      }
      expect((await get("/admin/contact-messages", adminToken)).data.count).toBe(0);
    });

    it("limits the messages of one email address", async () => {
      const send = (email: string) => post("/store/contact", { ...MESSAGE, email });
      for (let i = 0; i < 5; i++) expect((await send("many@example.com")).status).toBe(200);
      expect((await send(" MANY@example.com")).status).toBe(429);
      expect((await send("other@example.com")).status).toBe(200);
    });

    it("limits the messages of one visitor, who can't pose as another", async () => {
      let sent = 0;
      // The proxy adds the last address. The first one is made up by the visitor.
      const send = (ip: string) =>
        api.post(
          "/store/contact",
          { ...MESSAGE, email: `visitor-${++sent}@example.com` },
          {
            validateStatus: () => true,
            headers: {
              "x-publishable-api-key": publishableKey,
              "x-forwarded-for": `198.51.100.${sent}, ${ip}`,
            },
          }
        );
      for (let i = 0; i < 30; i++) expect((await send("203.0.113.1")).status).toBe(200);
      expect((await send("203.0.113.1")).status).toBe(429);
      expect((await send("203.0.113.2")).status).toBe(200);
    });

    it("lists messages by status and resolves them", async () => {
      await post("/store/contact", { ...MESSAGE, email: "first@example.com" });
      await post("/store/contact", { ...MESSAGE, email: "second@example.com" });
      const list = async (query: string) =>
        (await get(`/admin/contact-messages?${query}`, adminToken)).data;
      const all = await list("limit=1");
      expect(all.count).toBe(2);
      expect(all.messages.map(({ email }) => email)).toEqual(["second@example.com"]);

      const path = `/admin/contact-messages/${all.messages[0].id}`;
      const resolved = await post(path, { status: "resolved" }, adminToken);
      expect(resolved.data.message.status).toBe("resolved");
      expect((await list("status=resolved")).messages.map(({ email }) => email)).toEqual([
        "second@example.com",
      ]);
      expect((await list("status=new")).count).toBe(1);

      expect((await post(path, { status: "deleted" }, adminToken)).status).toBe(400);
      expect((await post(path, { status: "new" })).status).toBe(401);
      const missing = "/admin/contact-messages/missing";
      expect((await post(missing, { status: "new" }, adminToken)).status).toBe(404);
    });

    it("undoes every change when a later step fails", async () => {
      const container = getContainer();
      await save("hero", { ...hero, title: "Before" });
      await save("marquee", marquee);
      const message = await container.resolve(CONTACT_MODULE).createContactMessages(MESSAGE);
      const before = await get("/admin/store-content", adminToken);

      await expect(
        failingWorkflow(container).run({ input: { message_id: message.id } })
      ).rejects.toThrow("later step failed");

      const after = await get("/admin/store-content", adminToken);
      expect(after.data.store_content).toEqual(before.data.store_content);
      expect(after.data.edited.sort()).toEqual(before.data.edited.sort());
      const { messages } = (await get("/admin/contact-messages", adminToken)).data;
      expect(messages.map(({ id, status }) => ({ id, status }))).toEqual([
        { id: message.id, status: "new" },
      ]);
    });
  },
});
