import { MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows";
import { detachCustomerStep } from "./remove-customer-logins";

export const FACEBOOK_PROVIDER = "facebook";

type ConnectFacebookCustomerInput = { auth_identity_id: string };

const findFacebookCustomerStep = createStep(
  "find-facebook-customer",
  async ({ auth_identity_id }: ConnectFacebookCustomerInput, { container }) => {
    const authIdentity = await container
      .resolve(Modules.AUTH)
      .retrieveAuthIdentity(auth_identity_id, { relations: ["provider_identities"] });
    const login = authIdentity.provider_identities?.find(
      ({ provider }) => provider === FACEBOOK_PROVIDER
    );
    if (!login) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This isn't a Facebook login");
    }

    const customerService = container.resolve(Modules.CUSTOMER);
    const customer_id = authIdentity.app_metadata?.customer_id as string | undefined;
    // The customer can be deleted while the login still points to it
    const isConnected =
      !!customer_id && !!(await customerService.listCustomers({ id: customer_id })).length;

    const profile = login.user_metadata as Record<string, string | undefined> | undefined;
    const email = profile?.email?.trim().toLowerCase() ?? "";
    if (!isConnected) {
      if (!email) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "Facebook didn't share your email address. Please allow it, or sign up with your email."
        );
      }
      // Facebook doesn't say whether the address was confirmed, so it can't open an account that
      // someone else may own
      if ((await customerService.listCustomers({ email, has_account: true })).length) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "You already have an account with this email address. Please log in the way you did before."
        );
      }
    }

    return new StepResponse({
      isConnected,
      isOutdated: !isConnected && !!customer_id,
      email,
      first_name: profile?.first_name ?? "",
      last_name: profile?.last_name ?? "",
    });
  }
);

/** Creates a customer for a first Facebook login. Later logins already have one. */
export const connectFacebookCustomerWorkflow = createWorkflow(
  "connect-facebook-customer",
  function (input: ConnectFacebookCustomerInput) {
    const found = findFacebookCustomerStep(input);

    when({ found }, ({ found }) => found.isOutdated).then(() => {
      detachCustomerStep(transform({ input }, ({ input }) => [input.auth_identity_id]));
    });

    when({ found }, ({ found }) => !found.isConnected).then(() => {
      createCustomerAccountWorkflow.runAsStep({
        input: {
          authIdentityId: input.auth_identity_id,
          customerData: {
            email: found.email,
            first_name: found.first_name,
            last_name: found.last_name,
          },
        },
      });
    });

    return new WorkflowResponse(found);
  }
);
