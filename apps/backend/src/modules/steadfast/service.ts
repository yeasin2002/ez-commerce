import { MedusaError, MedusaService } from "@medusajs/framework/utils";
import { SteadfastClient, SteadfastOptions } from "./client";
import Consignment from "./models/consignment";

class SteadfastModuleService extends MedusaService({ Consignment }) {
  protected readonly client_: SteadfastClient | null;

  constructor(container: Record<string, unknown>, options: Partial<SteadfastOptions> = {}) {
    // @ts-ignore MedusaService passes its arguments on
    super(...arguments);
    this.client_ = options.api_key ? new SteadfastClient(options as SteadfastOptions) : null;
  }

  get isEnabled() {
    return !!this.client_;
  }

  get courier() {
    if (!this.client_) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Steadfast is not set up.");
    }
    return this.client_;
  }
}

export default SteadfastModuleService;
