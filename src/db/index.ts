import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { databaseUrl } from "./url";

export { databaseUrl };

/**
 * Connexion Postgres, ouverte au premier appel.
 *
 * - Sur Vercel (serverless) : connexion poolée.
 * - Ailleurs : connexion directe, le pooler pouvant être injoignable en local.
 * Sans URL, `getDb()` lève une erreur. La lecture du catalogue JSON ne passe pas ici.
 */
let cached: PostgresJsDatabase<typeof schema> | undefined;

export function getDb() {
  if (cached) return cached;
  const connectionString = databaseUrl();
  if (!connectionString) {
    throw new Error(
      "Aucune URL de base de données trouvée (DATABASE_URL / POSTGRES_URL / STORAGE_URL)",
    );
  }
  const client = postgres(connectionString, { prepare: false });
  cached = drizzle(client, { schema });
  return cached;
}

export { schema };
