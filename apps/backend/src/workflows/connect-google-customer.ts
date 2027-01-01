import { MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createCustomerAccountWorkflow,
  deleteCustomerAddressesWorkflow,
  updateCustomersWorkflow,
} from "@medusajs/medusa/core-flows";
import { PASSWORD_PROVIDER } from "../utils/password-session";
import { FACEBOOK_PROVIDER } from "./connect-facebook-customer";
import { detachCustomerStep } from "./remove-customer-logins";

export const GOOGLE_PROVIDER = "google";

type ConnectGoogleCustomerInput = { auth_identity_id: string };

/** Reads who signed in and finds the account that already uses the email address. */
const findGoogleCustomerStep = createStep(
  "find-google-customer",
  async ({ auth_identity_id }: ConnectGoogleCustomerInput, { container }) => {
    const authIdentity = await container
      .resolve(Modules.AUTH)
      .retrieveAuthIdentity(auth_identity_id, { relations: ["provider_identities"] });
    // Medusa's Google provider refuses a login unless Google says the email is verified
    const profile = authIdentity.provider_identities?.find(
      ({ provider }) => provider === GOOGLE_PROVIDER
    )?.user_metadata as Record<string, string | undefined> | undefined;
    const email = profile?.email?.trim().toLowerCase();
    if (!email) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This isn't a Google login");
    }

    const customerService = container.resolve(Modules.CUSTOMER);
    const { customer_id, password_identity_id } = authIdentity.app_metadata ?? {};
    // The customer can be deleted while the login still points to it
    const isConnected =
      !!customer_id && !!(await customerService.listCustomers({ id: customer_id as string })).length;
    const [customer] = isConnected
      ? []
      : await customerService.listCustomers(
          { email, has_account: true },
          { relations: ["addresses"] }
        );

    // Facebook doesn't say whether it confirmed the address, so this account may be a stranger's
    const logins = customer
      ? await container
          .resolve(Modules.AUTH)
          .listAuthIdentities(
            { app_metadata: { customer_id: customer.id } },
            { relations: ["provider_identities"], take: null }
          )
      : [];
    if (
      logins.some(({ provider_identities }) =>
        provider_identities?.some(({ provider }) => provider === FACEBOOK_PROVIDER)
      )
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "You already have an account that uses Facebook. Please log in with Facebook."
      );
    }

    return new StepResponse({
      isConnected,
      isOutdated: !isConnected && !!(customer_id || password_identity_id),
      customer_id: customer?.id,
      address_ids: customer?.addresses.map(({ id }) => id) ?? [],
      email,
      first_name: profile?.given_name ?? "",
      last_name: profile?.family_name ?? "",
    });
  }
);

type ConnectInput = { auth_identity_id: string; customer_id: string; email: string };

/**
 * Anyone can open a password account with someone else's email address. Google proves who owns the
 * address, so a password whose owner never confirmed it is removed. That also ends its sessions.
 */
const removeUnverifiedPasswordsStep = createStep(
  "remove-unverified-passwords",
  async ({ customer_id, email }: ConnectInput, { container }) => {
    const authService = container.resolve(Modules.AUTH);
    const identities = await authService.listAuthIdentities(
      { app_metadata: { customer_id } },
      { relations: ["provider_identities"], take: null }
    );

    const previous: { id: string; provider_metadata: Record<string, unknown> }[] = [];
    let password_identity_id: string | undefined;
    let isOwnerVerified = false;
    for (const identity of identities) {
      const password = identity.provider_identities?.find(
        ({ provider }) => provider === PASSWORD_PROVIDER
      );
      if (!password) continue;
      const isOwnEmail = password.entity_id.toLowerCase() === email;
      if (isOwnEmail || !password_identity_id) password_identity_id = identity.id;
      // Opens the admin too. Only an invited person can have one, never a stranger.
      if (identity.app_metadata?.user_id) continue;

      const verifications = await authService.listAuthVerifications({
        auth_identity_id: identity.id,
        entity_id: password.entity_id,
        entity_type: "email",
      });
      if (isOwnEmail && verifications.some(({ verified_at }) => verified_at)) {
        isOwnerVerified = true;
        continue;
      }
      // Already removed when the owner connected another Google login
      if (!password.provider_metadata?.password) continue;
      previous.push({ id: password.id, provider_metadata: password.provider_metadata ?? {} });
    }

    await authService.updateProviderIdentities(
      previous.map(({ id, provider_metadata }) => ({
        id,
        provider_metadata: {
          ...provider_metadata,
          password: null,
          password_updated_at: new Date().toISOString(),
        },
      }))
    );
    return new StepResponse(
      {
        password_identity_id,
        password_removed: previous.length > 0,
        isTakenOver: previous.length > 0 && !isOwnerVerified,
      },
      previous
    );
  },
  async (previous, { container }) => {
    if (!previous?.length) return;
    await container.resolve(Modules.AUTH).updateProviderIdentities(
      previous.map(({ id, provider_metadata }) => ({
        id,
        // Metadata is merged, so a value that wasn't there before is cleared
        provider_metadata: { password_updated_at: null, ...provider_metadata },
      }))
    );
  }
);

const connectIdentityStep = createStep(
  "connect-google-identity",
  async (
    {
      auth_identity_id,
      customer_id,
      password_identity_id,
    }: ConnectInput & { password_identity_id?: string },
    { container }
  ) => {
    await container.resolve(Modules.AUTH).updateAuthIdentities({
      id: auth_identity_id,
      app_metadata: { customer_id, ...(password_identity_id ? { password_identity_id } : {}) },
    });
    return new StepResponse(undefined, auth_identity_id);
  },
  async (auth_identity_id, { container }) => {
    if (!auth_identity_id) return;
    await container.resolve(Modules.AUTH).updateAuthIdentities({
      id: auth_identity_id,
      app_metadata: { customer_id: null, password_identity_id: null },
    });
  }
);

/**
 * Medusa stores a Google login and a password login as two auth identities, even for the same
 * email address. This points the Google one to the customer of the password one, or to a new
 * customer when there is none.
 */
export const connectGoogleCustomerWorkflow = createWorkflow(
  "connect-google-customer",
  function (input: ConnectGoogleCustomerInput) {
    const found = findGoogleCustomerStep(input);

    when({ found }, ({ found }) => found.isOutdated).then(() => {
      detachCustomerStep(transform({ input }, ({ input }) => [input.auth_identity_id]));
    });

    when({ found }, ({ found }) => !found.isConnected && !found.customer_id).then(() => {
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

    const existing = when({ found }, ({ found }) => !!found.customer_id).then(() => {
      const connectInput = transform({ input, found }, ({ input, found }) => ({
        auth_identity_id: input.auth_identity_id,
        customer_id: found.customer_id!,
        email: found.email,
      }));
      const passwords = removeUnverifiedPasswordsStep(connectInput);
      connectIdentityStep(
        transform({ connectInput, passwords }, ({ connectInput, passwords }) => ({
          ...connectInput,
          password_identity_id: passwords.password_identity_id,
        }))
      );
      return passwords;
    });

    // A stranger filled in these details. Orders stay, because they are the store's records.
    when({ existing }, ({ existing }) => !!existing?.isTakenOver).then(() => {
      deleteCustomerAddressesWorkflow.runAsStep({ input: { ids: found.address_ids } });
      updateCustomersWorkflow.runAsStep({
        input: transform({ found }, ({ found }) => ({
          selector: { id: found.customer_id! },
          update: {
            first_name: found.first_name,
            last_name: found.last_name,
            company_name: null,
            phone: null,
          },
        })),
      });
    });

    return new WorkflowResponse(
      transform({ existing }, ({ existing }) => ({
        password_removed: !!existing?.password_removed,
      }))
    );
  }
);
