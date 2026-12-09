/**
 * Synchronise la table Postgres `events` avec `src/data/events.json`.
 *
 * Dry-run par défaut : aucune connexion, aucune écriture.
 *   npm run db:sync
 *
 * Écriture idempotente (upsert sur `slug`) :
 *   npm run db:sync -- --apply
 *
 * Le statut enregistré est déduit de la date (heure de Douala), pas du champ saisi.
 * Seuls les slugs retirés du catalogue sont supprimés (Café Cursor Yaoundé #02,
 * non confirmé). Toute autre ligne absente du JSON est laissée en place et signalée.
 *
 * Ne pas lancer `--apply` sur la base en production tant qu'Emmanuel n'a pas validé
 * la mise en ligne. Ce script ne se connecte pas tout seul.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { eventsFromCatalog, planEventSync, type Event } from "../src/data/event-facts";
import { databaseUrl } from "../src/db/url";

function loadEnv(file: string) {
  try {
    const content = readFileSync(path.join(process.cwd(), file), "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    /* fichier absent */
  }
}

function databaseHost(url: string): string {
  try {
    const parsed = new URL(url.replace(/^postgres(?:ql)?:/i, "http:"));
    return parsed.host || "(hôte vide)";
  } catch {
    return "(hôte illisible)";
  }
}

function printCatalog(events: Event[]) {
  for (const event of events) {
    console.log(
      `  upsert  ${event.slug}  ${event.startDateISO} → ${event.endDateISO}  ${event.status}  ${event.name}`,
    );
  }
}

async function main() {
  loadEnv(".env.local");
  loadEnv(".env");

  const apply = process.argv.includes("--apply");
  const events = eventsFromCatalog();
  const slugs = events.map((event) => event.slug);

  if (!apply) {
    const plan = planEventSync(slugs, null);
    console.log("Dry-run. Aucune connexion à la base.");
    console.log(`${events.length} événement(s) seraient écrits (upsert sur slug) :`);
    printCatalog(events);
    console.log(
      `Slugs retirés, supprimés seulement s'ils sont encore en base : ${plan.retired.join(", ") || "(aucun)"}`,
    );
    console.log("Les autres lignes déjà en base et absentes de ce catalogue ne sont pas supprimées.");
    console.log("Pour écrire : npm run db:sync -- --apply");
    return;
  }

  const url = databaseUrl();
  if (!url) {
    throw new Error("DATABASE_URL introuvable. --apply n'a rien écrit.");
  }

  console.log(`Écriture dans ${databaseHost(url)}.`);

  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { eq } = await import("drizzle-orm");
  const postgres = (await import("postgres")).default;
  const { events: eventsTable } = await import("../src/db/schema");

  const client = postgres(url, { prepare: false });
  const db = drizzle(client);

  try {
    const existing = await db.select({ slug: eventsTable.slug }).from(eventsTable);
    const plan = planEventSync(
      slugs,
      existing.map((row) => row.slug),
    );

    for (const event of events) {
      await db
        .insert(eventsTable)
        .values({
          slug: event.slug,
          status: event.status,
          startDateISO: event.startDateISO,
          endDateISO: event.endDateISO,
          data: event,
        })
        .onConflictDoUpdate({
          target: eventsTable.slug,
          set: {
            status: event.status,
            startDateISO: event.startDateISO,
            endDateISO: event.endDateISO,
            data: event,
          },
        });
      console.log(`  upsert  ${event.slug}  ${event.status}`);
    }

    for (const slug of plan.removals) {
      await db.delete(eventsTable).where(eq(eventsTable.slug, slug));
      console.log(`  delete  ${slug}`);
    }

    if (plan.untouched.length) {
      console.log(`Laissés en place : ${plan.untouched.join(", ")}`);
    }
    console.log(
      `${events.length} upsert(s), ${plan.removals.length} suppression(s). Relancer la commande ne change plus rien si le JSON n'a pas bougé.`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
