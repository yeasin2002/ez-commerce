import { MedusaError } from "@medusajs/framework/utils";

export type SteadfastOptions = {
  api_key: string;
  secret_key: string;
  /** Address of a fake courier for tests. Ignored in production. */
  base_url?: string;
};

type Parcel = {
  invoice: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  cod_amount: number;
  note?: string;
};

type SteadfastResponse = {
  status?: number | string;
  message?: string;
  errors?: Record<string, string[] | string>;
  delivery_status?: string;
  consignment?: { consignment_id?: number | string; tracking_code?: string; status?: string };
};

const notAllowed = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

export class SteadfastClient {
  private readonly baseUrl: string;

  constructor(private readonly options: SteadfastOptions) {
    this.baseUrl =
      (process.env.NODE_ENV !== "production" && options.base_url) ||
      "https://portal.packzy.com/api/v1";
  }

  async createParcel(parcel: Parcel) {
    const { consignment, errors, message } = await this.request("/create_order", parcel);
    if (!consignment?.consignment_id || !consignment.tracking_code) {
      const reasons = Object.values(errors ?? {}).flat().join(" ") || message;
      throw notAllowed(`Steadfast didn't accept the parcel: ${reasons || "no reason given"}`);
    }
    return {
      consignment_id: String(consignment.consignment_id),
      tracking_code: consignment.tracking_code,
      status: consignment.status ?? "in_review",
    };
  }

  /** The status of a parcel, or null when Steadfast doesn't know it */
  async getStatus(by: "cid" | "invoice" | "trackingcode", value: string) {
    const { delivery_status } = await this.request(
      `/status_by_${by}/${encodeURIComponent(value)}`
    );
    return delivery_status ?? null;
  }

  private async request(path: string, body?: object): Promise<SteadfastResponse> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: body ? "POST" : "GET",
        headers: {
          "Api-Key": this.options.api_key,
          "Secret-Key": this.options.secret_key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw notAllowed("Steadfast didn't answer. Please try again in a few minutes.");
    }
    if (response.status === 401 || response.status === 403) {
      throw notAllowed(
        "Steadfast refused the API key. Check STEADFAST_API_KEY and STEADFAST_SECRET_KEY."
      );
    }
    const data = (await response.json().catch(() => null)) as SteadfastResponse | null;
    // 4xx answers explain what is wrong with the parcel, or that it doesn't exist
    if (!data || response.status >= 500) {
      throw notAllowed("Steadfast has a problem right now. Please try again in a few minutes.");
    }
    return data;
  }
}
