import { createHmac, randomBytes } from "node:crypto";
import {
  AuthenticationInput,
  AuthenticationResponse,
  AuthIdentityProviderService,
  Logger,
} from "@medusajs/framework/types";
import { AbstractAuthModuleProvider, MedusaError } from "@medusajs/framework/utils";

type Options = { clientId: string; clientSecret: string; callbackUrl: string };

type Profile = {
  id?: string;
  name?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
};

const VERSION = "v25.0";
const GRAPH_URL = `https://graph.facebook.com/${VERSION}`;
const FAILED = "Facebook sign-in failed";

/** Login with Facebook. Medusa has no provider for it, so this follows Medusa's Google one. */
export default class FacebookAuthService extends AbstractAuthModuleProvider {
  static identifier = "facebook";
  static DISPLAY_NAME = "Facebook Authentication";

  private options_: Options;
  private logger_: Logger;

  static validateOptions(options: Record<string, unknown>) {
    for (const key of ["clientId", "clientSecret", "callbackUrl"]) {
      if (!options[key]) throw new Error(`Facebook ${key} is required`);
    }
  }

  constructor({ logger }: { logger: Logger }, options: Options) {
    // @ts-ignore
    super(...arguments);
    this.logger_ = logger;
    this.options_ = options;
  }

  async register(): Promise<AuthenticationResponse> {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Facebook does not support registration. Use method `authenticate` instead."
    );
  }

  async authenticate(
    _: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    const state = randomBytes(32).toString("hex");
    await authIdentityService.setState(state, { callback_url: this.options_.callbackUrl });

    const url = new URL(`https://www.facebook.com/${VERSION}/dialog/oauth`);
    url.searchParams.set("client_id", this.options_.clientId);
    url.searchParams.set("redirect_uri", this.options_.callbackUrl);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "public_profile,email");
    // Asks again for the email address when the customer refused it before
    url.searchParams.set("auth_type", "rerequest");
    url.searchParams.set("state", state);
    return { success: true, location: url.toString() };
  }

  async validateCallback(
    { query, body }: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    const code = query?.code ?? body?.code;
    const state = query?.state ?? body?.state;
    if (!code || !state || !(await authIdentityService.getState(state))) {
      return { success: false, error: FAILED };
    }

    try {
      const { id, ...profile } = await this.getProfile(code);
      if (!id) return { success: false, error: FAILED };
      return {
        success: true,
        authIdentity: await this.saveIdentity(id, profile, authIdentityService),
      };
    } catch (error) {
      this.logger_.error(`${FAILED}: ${(error as Error).message}`);
      return { success: false, error: FAILED };
    }
  }

  /** The code only works with this app's secret, so the profile can't come from another app. */
  private async getProfile(code: string): Promise<Profile> {
    const { clientId, clientSecret, callbackUrl } = this.options_;
    const { access_token } = await this.get<{ access_token: string }>("/oauth/access_token", {
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: callbackUrl,
      code,
    });
    return this.get<Profile>("/me", {
      fields: "id,name,email,first_name,last_name",
      access_token,
      appsecret_proof: createHmac("sha256", clientSecret).update(access_token).digest("hex"),
    });
  }

  private async get<T>(path: string, params: Record<string, string>): Promise<T> {
    const response = await fetch(`${GRAPH_URL}${path}?${new URLSearchParams(params)}`, {
      signal: AbortSignal.timeout(10_000),
    });
    // The address holds secrets, so only the status is reported
    if (!response.ok) throw new Error(`${path} answered ${response.status}`);
    return (await response.json()) as T;
  }

  private async saveIdentity(
    entity_id: string,
    user_metadata: Omit<Profile, "id">,
    authIdentityService: AuthIdentityProviderService
  ) {
    try {
      await authIdentityService.retrieve({ entity_id });
    } catch (error) {
      if ((error as MedusaError).type !== MedusaError.Types.NOT_FOUND) throw error;
      return authIdentityService.create({ entity_id, user_metadata });
    }
    return authIdentityService.update(entity_id, { user_metadata });
  }
}
