import { Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { deleteAuthIdentityStep } from "@medusajs/medusa/core-flows";

type RemoveCustomerLoginsInput = { customer_id: string };

/** What a login remembers about its customer */
const CUSTOMER_KEYS = ["customer_id", "password_identity_id"];

const findCustomerLoginsStep = createStep(
  "find-customer-logins",
  async ({ customer_id }: RemoveCustomerLoginsInput, { container }) => {
    const [customer] = await container.resolve(Modules.CUSTOMER).listCustomers({ id: customer_id });
    if (customer) return new StepResponse({ unused: [], shared: [] });

    const authService = container.resolve(Modules.AUTH);
    const own = await authService.listAuthIdentities(
      { app_metadata: { customer_id } },
      { take: null }
    );
    // Medusa keeps a Google login that points to a password login, but forgets its customer
    const pointing = await Promise.all(
      own.map(({ id }) =>
        authService.listAuthIdentities(
          { app_metadata: { password_identity_id: id } },
          { take: null }
        )
      )
    );
    const logins = [...new Map([...own, ...pointing.flat()].map((login) => [login.id, login])).values()];

    // Staff can use the same login for the admin
    const isShared = ({ app_metadata }: (typeof logins)[number]) =>
      Object.entries(app_metadata ?? {}).some(
        ([key, value]) => !CUSTOMER_KEYS.includes(key) && value !== null
      );
    return new StepResponse({
      unused: logins.filter((login) => !isShared(login)).map(({ id }) => id),
      shared: logins.filter(isShared).map(({ id }) => id),
    });
  }
);

/** Makes logins forget their customer. */
export const detachCustomerStep = createStep(
  "detach-customer",
  async (ids: string[], { container }) => {
    const authService = container.resolve(Modules.AUTH);
    const previous = ids.length ? await authService.listAuthIdentities({ id: ids }) : [];
    await authService.updateAuthIdentities(
      previous.map(({ id }) => ({
        id,
        app_metadata: { customer_id: null, password_identity_id: null },
      }))
    );
    return new StepResponse(
      undefined,
      previous.map(({ id, app_metadata }) => ({ id, app_metadata: app_metadata ?? {} }))
    );
  },
  async (previous, { container }) => {
    if (!previous?.length) return;
    await container.resolve(Modules.AUTH).updateAuthIdentities(previous);
  }
);

/**
 * Medusa deletes only one login together with a customer. This removes the others, which would
 * block a new account with the same email address.
 */
export const removeCustomerLoginsWorkflow = createWorkflow(
  "remove-customer-logins",
  function (input: RemoveCustomerLoginsInput) {
    const logins = findCustomerLoginsStep(input);
    detachCustomerStep(logins.shared);
    deleteAuthIdentityStep(transform({ logins }, ({ logins }) => ({ id: logins.unused })));
    return new WorkflowResponse(logins);
  }
);
