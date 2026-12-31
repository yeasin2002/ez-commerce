import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createReturnReasonsWorkflow } from "@medusajs/medusa/core-flows";

/**
 * Reasons customers choose from when they ask for a return. A store that already has reasons keeps
 * its own, so this is safe to run again.
 */
export default async function addReturnReasons({ container }: Pick<ExecArgs, "container">) {
  const { data: existing } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "return_reason", fields: ["id"] });
  if (existing.length) return;

  await createReturnReasonsWorkflow(container).run({
    input: {
      data: [
        { value: "does_not_fit", label: "Doesn't fit" },
        { value: "damaged", label: "Damaged or faulty" },
        { value: "wrong_item", label: "Not what I ordered" },
        { value: "changed_mind", label: "Changed my mind" },
      ],
    },
  });
}
