import {
  createApiKeysWorkflow,
  createUserAccountWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  createStep,
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { NEWSLETTER_MODULE } from "../../src/modules/newsletter";
import { createSubscriberStep } from "../../src/workflows/create-subscriber";

jest.setTimeout(180 * 1000);

const failStep = createStep("fail-after-subscribe", async () => {
  throw new Error("later step failed");
});

const failingWorkflow = createWorkflow(
  "test-create-subscriber-then-fail",
  function (input: { email: string }) {
    const subscriber = createSubscriberStep(input);
    failStep();
    return new WorkflowResponse(subscriber);
  }
);

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer, dbConnection }) => {
    // Return 4xx responses instead of throwing
    const validateStatus = () => true;
    let storeConfig: Record<string, unknown>;
    let adminConfig: Record<string, unknown>;

    const subscribe = (email: string) =>
      api.post("/store/newsletter", { email }, storeConfig);

    beforeEach(async () => {
      const container = getContainer();

      const { result: keys } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [{ title: "test", type: "publishable", created_by: "" }],
        },
      });
      storeConfig = {
        headers: { "x-publishable-api-key": keys[0].token },
        validateStatus,
      };

      const credentials = { email: "admin@example.com", password: "supersecret" };
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: {
          authIdentityId: authIdentity!.id,
          userData: { email: credentials.email },
        },
      });
      const login = await api.post("/auth/user/emailpass", credentials);
      adminConfig = {
        headers: { authorization: `Bearer ${login.data.token}` },
        validateStatus,
      };
    });

    it("runs against a temporary database", async () => {
      const { rows } = await dbConnection.raw("select current_database() as name");
      expect(rows[0].name).toMatch(/^medusa-.+-integration-\d+$/);
    });

    it("creates a subscriber with a lowercase email", async () => {
      const res = await subscribe("New.User@Example.com");

      expect(res.status).toBe(200);
      const list = await api.get("/admin/newsletter", adminConfig);
      expect(list.data.subscribers[0].email).toBe("new.user@example.com");
    });

    it("saves an email once, and answers the same both times", async () => {
      const first = await subscribe("dup@example.com");
      const second = await subscribe("DUP@example.com");

      expect(second.status).toBe(200);
      expect(second.data).toEqual(first.data);

      const list = await api.get("/admin/newsletter", adminConfig);
      expect(list.data.count).toBe(1);
    });

    it("rejects an invalid email", async () => {
      const res = await subscribe("not-an-email");
      expect(res.status).toBe(400);
    });

    it("requires auth for the admin list", async () => {
      const anonymous = await api.get("/admin/newsletter", { validateStatus });
      expect(anonymous.status).toBe(401);

      const admin = await api.get("/admin/newsletter", adminConfig);
      expect(admin.status).toBe(200);
      expect(admin.data.subscribers).toEqual([]);
    });

    it("deletes a subscriber", async () => {
      await subscribe("bye@example.com");
      const { data } = await api.get("/admin/newsletter", adminConfig);
      const path = `/admin/newsletter/${data.subscribers[0].id}`;

      const anonymous = await api.delete(path, { validateStatus });
      expect(anonymous.status).toBe(401);

      const res = await api.delete(path, adminConfig);
      expect(res.status).toBe(200);
      expect(res.data.deleted).toBe(true);

      const list = await api.get("/admin/newsletter", adminConfig);
      expect(list.data.count).toBe(0);
    });

    it("rolls back only subscribers created by the failed workflow", async () => {
      const container = getContainer();
      const service = container.resolve(NEWSLETTER_MODULE);
      await subscribe("existing@example.com");

      for (const email of ["existing@example.com", "fresh@example.com"]) {
        const { errors } = await failingWorkflow(container).run({
          input: { email },
          throwOnError: false,
        });
        expect(errors).toHaveLength(1);
      }

      const remaining = await service.listSubscribers();
      expect(remaining.map((s) => s.email)).toEqual(["existing@example.com"]);
    });

    // Last, because the limit stays for the other tests
    it("limits how often one visitor can subscribe addresses", async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 31; i++) statuses.push((await subscribe(`many${i}@example.com`)).status);
      expect(statuses.at(-1)).toBe(429);
    });
  },
});
