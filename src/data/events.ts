import { eq } from "drizzle-orm";
import { getDb, databaseUrl } from "@/db";
import { events as eventsTable } from "@/db/schema";
import {
  eventsFromCatalog,
  normalizeEvent,
  type Event,
} from "@/data/event-facts";

export type {
  Event,
  EventCopy,
  EventGalleryImage,
  EventLink,
  EventStatus,
} from "@/data/event-facts";
export {
  EVENT_TIME_ZONE,
  RETIRED_EVENT_SLUGS,
  calendarDate,
  countsInTotals,
  eventsFromCatalog,
  formatEventSchedule,
  localizeEvent,
  normalizeEvent,
  planEventSync,
  statusFromDates,
  todayISO,
} from "@/data/event-facts";

/**
 * Le site en ligne lit Postgres. Sans URL, ou avec `EVENTS_SOURCE=json`,
 * on sert `events.json` (développement, captures, build local).
 * `EVENTS_SOURCE=db` force la base même sans repli.
 */
export function readsJsonCatalog(): boolean {
  if (process.env.EVENTS_SOURCE === "json") return true;
  if (process.env.EVENTS_SOURCE === "db") return false;
  return !databaseUrl() && process.env.NODE_ENV !== "production";
}

export async function getEvents(): Promise<Event[]> {
  if (readsJsonCatalog()) return eventsFromCatalog();
  const rows = await getDb().select().from(eventsTable);
  return rows.map((row) => normalizeEvent(row.data));
}

export async function getEvent(slug: string): Promise<Event | null> {
  if (readsJsonCatalog()) {
    return eventsFromCatalog().find((event) => event.slug === slug) ?? null;
  }
  const [row] = await getDb()
    .select()
    .from(eventsTable)
    .where(eq(eventsTable.slug, slug))
    .limit(1);
  return row ? normalizeEvent(row.data) : null;
}

export async function eventExists(slug: string): Promise<boolean> {
  return (await getEvent(slug)) !== null;
}

function toRow(event: Event) {
  return {
    slug: event.slug,
    status: event.status,
    startDateISO: event.startDateISO,
    endDateISO: event.endDateISO,
    data: event,
  };
}

/** Insère un nouvel événement. Le statut écrit est celui déduit des dates. */
export async function createEvent(input: Event): Promise<Event> {
  const event = normalizeEvent(input);
  await getDb().insert(eventsTable).values(toRow(event));
  return event;
}

/** Met à jour (merge) un événement existant. Retourne `null` si introuvable. */
export async function updateEvent(slug: string, patch: Partial<Event>): Promise<Event | null> {
  const current = await getEvent(slug);
  if (!current) return null;
  const merged = normalizeEvent({ ...current, ...patch, slug });
  await getDb().update(eventsTable).set(toRow(merged)).where(eq(eventsTable.slug, slug));
  return merged;
}

/** Supprime un événement. Retourne `true` si une ligne a été supprimée. */
export async function deleteEvent(slug: string): Promise<boolean> {
  const deleted = await getDb()
    .delete(eventsTable)
    .where(eq(eventsTable.slug, slug))
    .returning({ slug: eventsTable.slug });
  return deleted.length > 0;
}

export async function getUpcomingEvents(): Promise<Event[]> {
  return (await getEvents())
    .filter((event) => event.status === "upcoming")
    .sort((a, b) => a.startDateISO.localeCompare(b.startDateISO));
}

export async function getOngoingEvents(): Promise<Event[]> {
  return (await getEvents())
    .filter((event) => event.status === "ongoing")
    .sort((a, b) => a.startDateISO.localeCompare(b.startDateISO));
}

export async function getPastEvents(): Promise<Event[]> {
  return (await getEvents())
    .filter((event) => event.status === "past")
    .sort((a, b) => b.endDateISO.localeCompare(a.endDateISO));
}
