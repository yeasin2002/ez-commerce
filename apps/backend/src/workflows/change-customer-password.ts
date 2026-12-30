import { MedusaError, Modules } from "@medusajs/framework/utils";
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";

const AUTH_PROVIDER = "emailpass";

export type ChangeCustomerPasswordInput = {
  auth_identity_id: string;
  current_password: string;
  new_password: string;
};

const verifyCurrentPasswordStep = createStep(
  "verify-current-password",
  async (input: ChangeCustomerPasswordInput, { container }) => {
    const authService = container.resolve(Modules.AUTH);

    const authIdentity = await authService.retrieveAuthIdentity(input.auth_identity_id, {
      relations: ["provider_identities"],
    });
    const entityId = authIdentity.provider_identities?.find(
      (identity) => identity.provider === AUTH_PROVIDER
    )?.entity_id;

    if (!entityId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This account doesn't sign in with a password"
      );
    }

    const { success } = await authService.authenticate(AUTH_PROVIDER, {
      body: { email: entityId, password: input.current_password },
    });

    if (!success) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Current password is incorrect");
    }

    return new StepResponse(entityId);
  }
);

type UpdatePasswordInput = {
  entity_id: string;
  current_password: string;
  new_password: string;
};

const updatePasswordStep = createStep(
  "update-password",
  async (input: UpdatePasswordInput, { container }) => {
    const { success, error } = await container.resolve(Modules.AUTH).updateProvider(AUTH_PROVIDER, {
      entity_id: input.entity_id,
      password: input.new_password,
    });

    if (!success) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, error ?? "Password update failed");
    }

    return new StepResponse(
      { success: true },
      { entity_id: input.entity_id, password: input.current_password }
    );
  },
  async (previous, { container }) => {
    if (!previous) return;
    await container.resolve(Modules.AUTH).updateProvider(AUTH_PROVIDER, previous);
  }
);

export const changeCustomerPasswordWorkflow = createWorkflow(
  "change-customer-password",
  function (input: ChangeCustomerPasswordInput) {
    const entityId = verifyCurrentPasswordStep(input);
    const result = updatePasswordStep({
      entity_id: entityId,
      current_password: input.current_password,
      new_password: input.new_password,
    });
    return new WorkflowResponse(result);
  }
);
