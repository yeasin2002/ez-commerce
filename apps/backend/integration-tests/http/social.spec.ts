import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils";
import { createStep, createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import {
  cancelOrderWorkflow,
  completeOrderWorkflow,
  createOrderFulfillmentWorkflow,
  createUserAccountWorkflow,
  deleteProductsWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed from "../../src/migration-scripts/initial-data-seed";
import { REVIEW_MODULE } from "../../src/modules/review";
import { WISHLIST_MODULE } from "../../src/modules/wishlist";
import { addWishlistItemsStep } from "../../src/workflows/add-wishlist-items";
import { createReviewStep } from "../../src/workflows/create-review";
import { deleteReviewStep } from "../../src/workflows/delete-review";
import { removeWishlistItemStep } from "../../src/workflows/remove-wishlist-item";
import { updateReviewStep } from "../../src/workflows/update-review";

jest.setTimeout(240 * 1000);

const PASSWORD = "supersecret";

const failStep = createStep("fail-after-change", async () => {
  throw new Error("later step failed");
});

// Every change of this feature, undone when a later step fails
const failingWorkflow = createWorkflow(
  "test-social-then-fail",
  function (input: {
    customer_id: string;
    new_product_id: string;
    saved_product_id: string;
    edited_id: string;
    deleted_id: string;
  }) {
    addWishlistItemsStep({
      customer_id: input.customer_id,
      product_ids: [input.new_product_id, input.saved_product_id],
    });
    removeWishlistItemStep({ customer_id: input.customer_id, product_id: input.saved_product_id });
    updateReviewStep({ filter: { id: input.edited_id }, data: { status: "rejected", rating: 1 } });
    deleteReviewStep({ id: input.deleted_id });
    createReviewStep({
      customer_id: "cus_new",
      product_id: input.new_product_id,
      order_id: "order_new",
      customer_name: "New",
      rating: 3,
      content: "Rolled back",
    });
    failStep();
    return new WorkflowResponse(undefined);
  }
);

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let products: { id: string; variantId: string }[];
    let productId: string;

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

    const createCustomer = async (email: string, first_name = "Rahim", last_name = "uddin") => {
      const credentials = { email, password: PASSWORD };
      const registered = await post("/auth/customer/emailpass/register", credentials);
      const created = await post(
        "/store/customers",
        { email, first_name, last_name },
        registered.data.token
      );
      const login = await post("/auth/customer/emailpass", credentials);
      return { id: created.data.customer.id as string, token: login.data.token as string };
    };

    const createAdmin = async () => {
      const credentials = { email: "admin@example.com", password: PASSWORD };
      const container = getContainer();
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: { authIdentityId: authIdentity!.id, userData: { email: credentials.email } },
      });
      return (await post("/auth/user/emailpass", credentials)).data.token as string;
    };

    const createOrder = async (token: string, variantId = products[0].variantId) => {
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1",
        city: "Dhaka",
        province: "BD-13",
        country_code: "bd",
        phone: "+8801700000000",
      };
      const { data } = await post("/store/carts", { region_id: regionId }, token);
      const path = `/store/carts/${data.cart.id}`;
      await post(`${path}/line-items`, { variant_id: variantId, quantity: 1 }, token);
      await post(path, { shipping_address: address, billing_address: address }, token);
      const options = await get(`/store/shipping-options?cart_id=${data.cart.id}`);
      await post(
        `${path}/shipping-methods`,
        { option_id: options.data.shipping_options[0].id },
        token
      );
      const collection = await post("/store/payment-collections", { cart_id: data.cart.id }, token);
      await post(
        `/store/payment-collections/${collection.data.payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" },
        token
      );
      const completed = await post(`${path}/complete`, {}, token);
      expect(completed.data.type).toBe("order");
      return completed.data.order.id as string;
    };

    const deliver = async (orderId: string) => {
      const container = getContainer();
      const order = await container
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { relations: ["items"] });
      const { result: fulfillment } = await createOrderFulfillmentWorkflow(container).run({
        input: { order_id: orderId, items: order.items!.map(({ id }) => ({ id, quantity: 1 })) },
      });
      await markOrderFulfillmentAsDeliveredWorkflow(container).run({
        input: { orderId, fulfillmentId: fulfillment.id },
      });
    };

    /** A customer who has received the first product. */
    const createBuyer = async (email: string, first_name?: string, last_name?: string) => {
      const customer = await createCustomer(email, first_name, last_name);
      await deliver(await createOrder(customer.token));
      return customer;
    };

    const review = (overrides = {}) => ({
      product_id: productId,
      rating: 4,
      title: "  Good  ",
      content: "  Fits well  ",
      ...overrides,
    });

    const getAccess = async (token: string) =>
      (await get(`/store/reviews/me?product_id=${productId}`, token)).data;

    const moderate = async (admin: string, id: string, status: string) => {
      const { data } = await get("/admin/reviews?limit=100", admin);
      const { updated_at } = data.reviews.find((r: { id: string }) => r.id === id);
      return post(`/admin/reviews/${id}`, { status, updated_at }, admin);
    };

    beforeAll(async () => {
      const container = getContainer();
      // `medusa db:migrate` creates this one through a core migration script
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });

      const [key] = await container
        .resolve(Modules.API_KEY)
        .listApiKeys({ type: "publishable" });
      publishableKey = key.token;
      const [region] = await container
        .resolve(Modules.REGION)
        .listRegions({ currency_code: "bdt" });
      regionId = region.id;
      products = (
        await container
          .resolve(Modules.PRODUCT)
          .listProducts({}, { relations: ["variants"], order: { id: "ASC" }, take: 100 })
      ).map(({ id, variants }) => ({ id, variantId: variants[0].id }));
      productId = products[0].id;
    });

    describe("who can review", () => {
      it("takes a delivered order with the product", async () => {
        const { token } = await createCustomer("buyer@example.com");
        const refuse = async (reason: string, message: RegExp) => {
          expect(await getAccess(token)).toEqual({ review: null, can_review: false, reason });
          const res = await post("/store/reviews", review(), token);
          expect(res.status).toBe(400);
          expect(res.data.message).toMatch(message);
        };

        await refuse("not_purchased", /bought this product/);
        await deliver(await createOrder(token, products[1].variantId));
        await refuse("not_purchased", /bought this product/);

        const orderId = await createOrder(token);
        await refuse("not_delivered", /after it has been delivered/);

        await deliver(orderId);
        expect(await getAccess(token)).toEqual({ review: null, can_review: true, reason: null });
        const res = await post("/store/reviews", review(), token);
        expect(res.status).toBe(200);
        expect(res.data.review).toEqual({
          id: expect.any(String),
          rating: 4,
          title: "Good",
          content: "Fits well",
          status: "pending",
          created_at: expect.any(String),
        });
      });

      it("accepts a completed order and ignores a cancelled one", async () => {
        const { token } = await createCustomer("buyer@example.com");
        const container = getContainer();
        await cancelOrderWorkflow(container).run({
          input: { order_id: await createOrder(token) },
        });
        expect((await getAccess(token)).reason).toBe("not_purchased");

        await completeOrderWorkflow(container).run({
          input: { orderIds: [await createOrder(token)] },
        });
        expect((await getAccess(token)).can_review).toBe(true);
      });

      it("finds the order among many others", async () => {
        const { id, token } = await createBuyer("buyer@example.com");
        await getContainer()
          .resolve(Modules.ORDER)
          .createOrders(
            Array.from({ length: 30 }, () => ({ customer_id: id, currency_code: "bdt" }))
          );
        const graph = jest.spyOn(getContainer().resolve(ContainerRegistrationKeys.QUERY), "graph");
        expect((await getAccess(token)).can_review).toBe(true);
        const call = graph.mock.calls.findIndex(([{ entity }]) => entity === "order");
        const { data } = await graph.mock.results[call].value;
        graph.mockRestore();
        // Only the order with this product is loaded
        expect(data).toHaveLength(1);
      });

      it("allows one review per product, also for simultaneous requests", async () => {
        const { token } = await createBuyer("buyer@example.com");
        const results = await Promise.all([
          post("/store/reviews", review(), token),
          post("/store/reviews", review(), token),
        ]);
        expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);

        const again = await post("/store/reviews", review(), token);
        expect(again.status).toBe(400);
        expect(again.data.message).toBe("You have already reviewed this product");
        expect((await getAccess(token)).reason).toBe("already_reviewed");
      });

      it("needs a signed-in customer", async () => {
        for (const res of [
          await get(`/store/reviews/me?product_id=${productId}`),
          await post("/store/reviews", review()),
          await post("/store/reviews/rev_1", review()),
          await del("/store/reviews/rev_1"),
        ]) {
          expect(res.status).toBe(401);
        }
      });

      it.each([
        { rating: 0 },
        { rating: 6 },
        { rating: 4.5 },
        { rating: "5" },
        { content: "   " },
        { content: "a".repeat(2001) },
        { title: "a".repeat(101) },
        { status: "approved" },
        { customer_id: "cus_1" },
      ])("rejects %p", async (overrides) => {
        const { token } = await createCustomer("buyer@example.com");
        const res = await post("/store/reviews", review(overrides), token);
        expect(res.status).toBe(400);
        expect(res.data.type).toBe("invalid_data");
      });
    });

    describe("own reviews", () => {
      it("goes back to pending after an edit", async () => {
        const admin = await createAdmin();
        const { token } = await createBuyer("buyer@example.com");
        const { data } = await post("/store/reviews", review(), token);
        const { id } = data.review;
        expect((await moderate(admin, id, "approved")).status).toBe(200);
        const list = `/store/reviews?product_id=${productId}`;
        expect((await get(list)).data.count).toBe(1);

        const edit = { rating: 2, title: "", content: "Shrank" };
        const edited = await post(`/store/reviews/${id}`, edit, token);
        expect(edited.status).toBe(200);
        expect(edited.data.review).toMatchObject({ ...edit, title: null, status: "pending" });
        expect((await get(list)).data.count).toBe(0);
      });

      it("can be deleted and written again", async () => {
        const { token } = await createBuyer("buyer@example.com");
        const { data } = await post("/store/reviews", review(), token);
        expect((await del(`/store/reviews/${data.review.id}`, token)).status).toBe(200);
        expect((await getAccess(token)).can_review).toBe(true);
        expect((await post("/store/reviews", review(), token)).status).toBe(200);
      });

      it("can't be changed by another customer", async () => {
        const { token } = await createBuyer("buyer@example.com");
        const other = await createCustomer("other@example.com");
        const { data } = await post("/store/reviews", review(), token);
        const path = `/store/reviews/${data.review.id}`;

        const edit = { rating: 1, content: "Hacked" };
        expect((await post(path, edit, other.token)).status).toBe(404);
        expect((await del(path, other.token)).status).toBe(404);
        expect((await getAccess(token)).review).toMatchObject({ rating: 4, content: "Fits well" });
      });
    });

    describe("public reviews", () => {
      it("shows approved ones only, without personal details", async () => {
        const admin = await createAdmin();
        const buyers = [
          await createBuyer("one@example.com", "Rahim", "uddin"),
          await createBuyer("two@example.com", "Karim", ""),
          await createBuyer("three@example.com", "Nadia", "Islam"),
        ];
        const ids: string[] = [];
        for (const [i, { token }] of buyers.entries()) {
          const { data } = await post("/store/reviews", review({ rating: 5 - i }), token);
          ids.push(data.review.id);
        }
        await moderate(admin, ids[0], "approved");
        await moderate(admin, ids[1], "approved");
        await moderate(admin, ids[2], "rejected");

        const { status, data } = await get(`/store/reviews?product_id=${productId}&limit=1`);
        expect(status).toBe(200);
        expect(data).toEqual({
          reviews: [
            {
              rating: 4,
              title: "Good",
              content: "Fits well",
              customer_name: "Karim",
              created_at: expect.any(String),
            },
          ],
          count: 2,
          average: 4.5,
          rating_counts: { 5: 1, 4: 1, 3: 0, 2: 0, 1: 0 },
          limit: 1,
          offset: 0,
        });
        const next = await get(`/store/reviews?product_id=${productId}&limit=1&offset=1`);
        expect(next.data.reviews).toMatchObject([{ rating: 5, customer_name: "Rahim U." }]);

        expect((await get("/store/reviews/ratings")).data).toEqual({
          ratings: { [productId]: { average: 4.5, count: 2 } },
        });
      });

      it("is empty for a product without reviews", async () => {
        const { data } = await get(`/store/reviews?product_id=${products[1].id}`);
        expect(data).toMatchObject({ reviews: [], count: 0, average: null });
      });

      it.each(["", "product_id=p&limit=51", "product_id=p&fields=customer_id", "product_id=p&status=pending"])(
        "rejects the query %p",
        async (query) => {
          expect((await get(`/store/reviews?${query}`)).status).toBe(400);
        }
      );
    });

    describe("admin", () => {
      it("lists, filters, moderates and deletes", async () => {
        const admin = await createAdmin();
        const { id: customer_id, token } = await createBuyer("buyer@example.com");
        const { data } = await post("/store/reviews", review(), token);
        const { id } = data.review;

        const pending = await get("/admin/reviews?status=pending", admin);
        expect(pending.data.count).toBe(1);
        expect(pending.data.reviews[0]).toMatchObject({
          id,
          customer_id,
          customer_name: "Rahim U.",
          product: { id: productId, title: expect.any(String) },
        });
        expect((await get("/admin/reviews?status=approved", admin)).data.count).toBe(0);
        expect((await get("/admin/reviews?status=other", admin)).status).toBe(400);

        const rejected = await moderate(admin, id, "rejected");
        expect(rejected.data.review.status).toBe("rejected");
        expect((await getAccess(token)).review.status).toBe("rejected");

        expect((await del(`/admin/reviews/${id}`, admin)).status).toBe(200);
        expect((await get("/admin/reviews", admin)).data.count).toBe(0);
        expect((await del(`/admin/reviews/${id}`, admin)).status).toBe(404);
      });

      it("can't approve a text the customer has changed meanwhile", async () => {
        const admin = await createAdmin();
        const { token } = await createBuyer("buyer@example.com");
        const { data } = await post("/store/reviews", review(), token);
        const path = `/admin/reviews/${data.review.id}`;
        const [seen] = (await get("/admin/reviews", admin)).data.reviews;
        await post(`/store/reviews/${seen.id}`, { rating: 1, content: "Spam" }, token);

        const body = { status: "approved", updated_at: seen.updated_at };
        const res = await post(path, body, admin);
        expect(res.status).toBe(400);
        expect(res.data.message).toMatch(/has changed/);
        expect((await getAccess(token)).review.status).toBe("pending");
      });

      it("is closed to customers and visitors", async () => {
        const { token } = await createCustomer("buyer@example.com");
        for (const auth of [undefined, token]) {
          expect((await get("/admin/reviews", auth)).status).toBe(401);
          expect((await post("/admin/reviews/rev_1", {}, auth)).status).toBe(401);
          expect((await del("/admin/reviews/rev_1", auth)).status).toBe(401);
        }
      });
    });

    describe("wishlist", () => {
      const path = "/store/customers/me/wishlist";

      it("merges a list without losing or repeating items", async () => {
        const { token } = await createCustomer("buyer@example.com");
        const other = await createCustomer("other@example.com");
        const ids = products.map(({ id }) => id);

        const single = await post(path, { product_ids: [ids[0]] }, token);
        expect(single.data).toEqual({ product_ids: [ids[0]] });

        for (let round = 0; round < 2; round++) {
          const { status, data } = await post(path, { product_ids: [...ids, ids[1]] }, token);
          expect(status).toBe(200);
          expect(data.product_ids.sort()).toEqual([...ids].sort());
        }
        expect((await get(path, token)).data.product_ids).toHaveLength(ids.length);
        expect((await get(path, other.token)).data.product_ids).toEqual([]);
      });

      it("returns long lists completely", async () => {
        const { id: customer_id, token } = await createCustomer("buyer@example.com");
        const container = getContainer();
        const created = await container.resolve(Modules.PRODUCT).createProducts(
          Array.from({ length: 120 }, (_, i) => ({
            title: `Product ${i}`,
            status: ProductStatus.PUBLISHED,
          }))
        );
        const product_ids = created.map(({ id }) => id);
        expect((await post(path, { product_ids }, token)).data.product_ids).toHaveLength(120);
        expect(
          await container.resolve(WISHLIST_MODULE).listWishlistItems({ customer_id }, { take: 200 })
        ).toHaveLength(120);
      });

      it("removes an item, quietly when it isn't there", async () => {
        const { token } = await createCustomer("buyer@example.com");
        const [a, b] = products;
        await post(path, { product_ids: [a.id, b.id] }, token);
        for (let round = 0; round < 2; round++) {
          const { status, data } = await del(`${path}/${a.id}`, token);
          expect(status).toBe(200);
          expect(data).toEqual({ product_ids: [b.id] });
        }
      });

      it("leaves out deleted, unpublished and unknown products", async () => {
        const { token } = await createCustomer("buyer@example.com");
        const container = getContainer();
        const [kept, unpublished, deleted] = products.map(({ id }) => id);
        await post(path, { product_ids: [kept, unpublished, deleted, "prod_unknown"] }, token);
        await deleteProductsWorkflow(container).run({ input: { ids: [deleted] } });
        const setStatus = (status: ProductStatus) =>
          updateProductsWorkflow(container).run({
            input: { products: [{ id: unpublished, status }] },
          });

        await setStatus(ProductStatus.DRAFT);
        expect((await get(path, token)).data.product_ids).toEqual([kept]);
        await setStatus(ProductStatus.PUBLISHED);
        expect((await get(path, token)).data.product_ids.sort()).toEqual(
          [kept, unpublished].sort()
        );
      });

      it("checks the request", async () => {
        const { token } = await createCustomer("buyer@example.com");
        for (const product_ids of [undefined, [], [1], Array(501).fill("prod_1")]) {
          expect((await post(path, { product_ids }, token)).status).toBe(400);
        }
        expect((await get(path)).status).toBe(401);
        expect((await post(path, { product_ids: [productId] })).status).toBe(401);
        expect((await del(`${path}/${productId}`)).status).toBe(401);
      });
    });

    it("undoes every change when a later step fails", async () => {
      const container = getContainer();
      const reviews = container.resolve(REVIEW_MODULE);
      const wishlist = container.resolve(WISHLIST_MODULE);
      const [saved, fresh] = products.map(({ id }) => id);
      const common = { product_id: saved, order_id: "order_1", rating: 5, content: "Good" };
      const [edited, deleted] = await reviews.createReviews([
        { ...common, customer_id: "cus_1", customer_name: "One", status: "approved" },
        { ...common, customer_id: "cus_2", customer_name: "Two", title: "Title" },
      ]);
      await wishlist.createWishlistItems([{ customer_id: "cus_1", product_id: saved }]);

      const { errors } = await failingWorkflow(container).run({
        input: {
          customer_id: "cus_1",
          new_product_id: fresh,
          saved_product_id: saved,
          edited_id: edited.id,
          deleted_id: deleted.id,
        },
        throwOnError: false,
      });
      expect(errors).toHaveLength(1);

      const remaining = await reviews.listReviews({}, { order: { customer_id: "ASC" } });
      expect(remaining).toMatchObject([
        { id: edited.id, status: "approved", rating: 5 },
        { id: deleted.id, title: "Title", status: "pending", created_at: deleted.created_at },
      ]);
      expect(await wishlist.listWishlistItems({})).toMatchObject([
        { customer_id: "cus_1", product_id: saved },
      ]);
    });
  },
});
