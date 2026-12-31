import { MedusaError, MedusaService } from "@medusajs/framework/utils";
import { SslcommerzClient, SslcommerzOptions } from "../sslcommerz/client";
import OnlinePayment from "./models/online-payment";

class OnlinePaymentModuleService extends MedusaService({ OnlinePayment }) {
  protected readonly client_: SslcommerzClient | null;

  constructor(container: Record<string, unknown>, options: Partial<SslcommerzOptions> = {}) {
    // @ts-ignore MedusaService passes its arguments on
    super(...arguments);
    this.client_ = options.store_id ? new SslcommerzClient(options as SslcommerzOptions) : null;
  }

  get isEnabled() {
    return !!this.client_;
  }

  get gateway() {
    if (!this.client_) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Online payment is not set up.");
    }
    return this.client_;
  }
}

export default OnlinePaymentModuleService;
