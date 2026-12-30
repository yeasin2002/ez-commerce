// @medusajs/test-utils requires "pg-god" without declaring it as a dependency.
// This provides the two functions it uses.
const { Client } = require("@medusajs/framework/pg");

async function run(sql, { user, password, host, port }) {
  const client = new Client({ user, password, host, port, database: "postgres" });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

function assertTestDatabase(name) {
  if (!/^medusa-.+-integration-\d+$/.test(name)) {
    throw new Error(`Refusing to create or drop non-test database "${name}"`);
  }
}

module.exports = {
  createDatabase: async ({ databaseName }, credentials) => {
    assertTestDatabase(databaseName);
    await run(`DROP DATABASE IF EXISTS "${databaseName}"`, credentials);
    await run(`CREATE DATABASE "${databaseName}"`, credentials);
  },
  dropDatabase: async ({ databaseName }, credentials) => {
    assertTestDatabase(databaseName);
    await run(`DROP DATABASE IF EXISTS "${databaseName}"`, credentials);
  },
};
