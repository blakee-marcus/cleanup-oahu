import { loadAuthConfig } from "../src/lib/auth/config.ts";
import { AuthDatabase } from "../src/lib/auth/database.ts";

const config = loadAuthConfig();
const database = new AuthDatabase(config.databasePath);

try {
  const versions = database.appliedMigrationVersions().join(", ");
  console.log(`Authentication migrations applied: ${versions || "none"}`);
  console.log(`Database: ${config.databasePath}`);
} finally {
  database.close();
}
