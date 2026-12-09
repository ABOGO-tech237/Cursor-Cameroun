/**
 * URL Postgres, sans ouvrir de connexion.
 * Séparé du client pour que les lectures du catalogue JSON n'importent pas le driver.
 */
export function databaseUrl(): string | undefined {
  const pooled =
    process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? process.env.STORAGE_URL;
  const direct = process.env.DATABASE_URL_UNPOOLED ?? process.env.POSTGRES_URL_NON_POOLING;
  const connectionString = process.env.VERCEL ? (pooled ?? direct) : (direct ?? pooled);
  return connectionString || undefined;
}
