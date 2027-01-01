import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ModulesSdkUtils } from "@medusajs/framework/utils";

const compose = readFileSync(
  join(__dirname, "../../../../../deploy/docker-compose.production.yml"),
  "utf8"
);

it("doesn't ask the bundled database, which has no SSL, for SSL during migrations", () => {
  const clientUrl = compose.match(/DATABASE_URL: (.+@postgres:.+)/)![1].replace(/\$\{.+?\}/, "pw");
  const { driverOptions } = ModulesSdkUtils.loadDatabaseConfig("test", {
    database: { clientUrl },
  }) as { driverOptions: { connection: { ssl: unknown } } };
  expect(driverOptions.connection.ssl).toBe(false);
});
