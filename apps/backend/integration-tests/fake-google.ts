import { createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { createServer } from "node:http";

type Profile = {
  sub: string;
  email: string;
  email_verified: boolean;
  given_name?: string;
  family_name?: string;
};

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/**
 * Google's token and key endpoints on a local port. Medusa's provider has fixed addresses, so
 * `install` sends its requests here. Requests to any other address are left alone.
 */
export class FakeGoogle {
  readonly clientId = "test-client";
  readonly clientSecret = "test-secret";
  private keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
  private logins = new Map<string, { profile: Profile; redirectUri: string }>();
  private realFetch = globalThis.fetch;
  private address = "";

  private server = createServer((req, res) => {
    const url = new URL(req.url!, this.address);
    const answer = (status: number, body: object) =>
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

    if (url.pathname === "/certs") {
      return answer(200, { pem: this.keys.publicKey.export({ type: "spki", format: "pem" }) });
    }
    const code = url.searchParams.get("code") ?? "";
    const login = this.logins.get(code);
    this.logins.delete(code);
    const isValid =
      req.method === "POST" &&
      url.searchParams.get("client_id") === this.clientId &&
      url.searchParams.get("client_secret") === this.clientSecret &&
      url.searchParams.get("redirect_uri") === login?.redirectUri;
    if (!login || !isValid) return answer(400, { error: "invalid_grant" });
    return answer(200, { id_token: this.sign(login.profile) });
  });

  private sign(profile: Profile) {
    const now = Math.floor(Date.now() / 1000);
    const content = [
      encode({ alg: "RS256", typ: "JWT", kid: "test" }),
      encode({
        iss: "https://accounts.google.com",
        aud: this.clientId,
        iat: now,
        exp: now + 300,
        ...profile,
      }),
    ].join(".");
    const signature = createSign("RSA-SHA256").update(content).sign(this.keys.privateKey);
    return `${content}.${signature.toString("base64url")}`;
  }

  async start() {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    this.address = `http://127.0.0.1:${(this.server.address() as { port: number }).port}`;
    globalThis.fetch = (input, init) => {
      const url = new URL(String(input));
      return this.realFetch(
        url.hostname === "oauth2.googleapis.com" ? `${this.address}/token${url.search}` : input,
        init
      );
    };
  }

  stop() {
    globalThis.fetch = this.realFetch;
    this.server.close();
  }

  /** Replaces the key client, whose real version loads a package that Jest can't. */
  keyClient = () => ({
    getSigningKey: async (_kid: string, done: (error: unknown, key?: object) => void) => {
      try {
        const { pem } = await (await this.realFetch(`${this.address}/certs`)).json();
        done(null, { getPublicKey: () => pem });
      } catch (error) {
        done(error);
      }
    },
  });

  /** The person signs in on Google's page. Returns the code Google puts in the callback address. */
  signIn(location: string, profile: Profile) {
    const redirectUri = new URL(location).searchParams.get("redirect_uri")!;
    const code = `4/${randomBytes(12).toString("hex")}`;
    this.logins.set(code, { profile, redirectUri });
    return code;
  }
}
