import catalog from "./events.json";

export type EventStatus = "upcoming" | "past" | "ongoing";

export type EventLink = {
  label: string;
  href: string;
  labelEn?: string;
};

export type EventGalleryImage = {
  src: string;
  alt: string;
  caption?: string;
  altEn?: string;
  captionEn?: string;
};

export type EventCopy = {
  name?: string;
  shortDescription?: string;
  about?: string;
  city?: string;
  venue?: string;
  program?: string[];
};

export type Event = {
  slug: string;
  name: string;
  dateISO: string;
  startDateISO: string;
  endDateISO: string;
  startTime?: string;
  endTime?: string;
  city: string;
  venue?: string;
  shortDescription: string;
  status: EventStatus;
  lumaUrl?: string;
  program?: string[];
  projects?: EventLink[];
  links?: EventLink[];
  gallery?: EventGalleryImage[];
  coverImage?: string;
  about?: string;
  /** Texte anglais. Le français reste la langue des champs principaux. */
  en?: EventCopy;
  /**
   * `false` pour un atelier qui reste visible mais n'entre pas dans les
   * totaux (mini-hackathon en ligne, consigne du dossier d'événements).
   */
  countInTotals?: boolean;
};

/** Heure légale du Cameroun. Les dates d'événements sont des jours civils, pas des instants UTC. */
export const EVENT_TIME_ZONE = "Africa/Douala";

/**
 * Fiches retirées du catalogue tant qu'elles ne sont pas confirmées.
 * Le script de synchro les supprime de la base si elles y sont encore.
 * Il ne supprime aucune autre ligne absente du JSON.
 */
export const RETIRED_EVENT_SLUGS = ["cafe-cursor-yaounde-01"] as const;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayISO(now = new Date(), timeZone = EVENT_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** `past` si le jour de fin est passé, `upcoming` s'il n'a pas commencé, sinon `ongoing`. */
export function statusFromDates(
  startDateISO: string,
  endDateISO: string,
  now = new Date(),
): EventStatus | null {
  if (!ISO_DATE.test(startDateISO) || !ISO_DATE.test(endDateISO)) return null;
  const today = todayISO(now);
  if (endDateISO < today) return "past";
  if (startDateISO > today) return "upcoming";
  return "ongoing";
}

/** Date civile locale, pour éviter le décalage de `new Date("YYYY-MM-DD")` (minuit UTC). */
export function calendarDate(iso: string): Date {
  const match = ISO_DATE.exec(iso);
  if (!match) return new Date(iso);
  return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

export function formatEventSchedule(
  event: Pick<Event, "startDateISO" | "endDateISO" | "startTime" | "endTime">,
  locale: string,
) {
  const start = calendarDate(event.startDateISO);
  const end = calendarDate(event.endDateISO);
  const monthShort = new Intl.DateTimeFormat(locale, { month: "short" })
    .format(start)
    .replace(".", "")
    .toUpperCase();
  const day = String(start.getDate());
  const full = (date: Date) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(date);
  const fullDate =
    event.startDateISO === event.endDateISO ? full(start) : `${full(start)} → ${full(end)}`;
  const time =
    event.startTime && event.endTime
      ? `${event.startTime} - ${event.endTime}`
      : event.startTime || event.endTime || "";
  return { monthShort, day, fullDate, time };
}

export function countsInTotals(event: { countInTotals?: boolean }): boolean {
  return event.countInTotals !== false;
}

/** Aligne les dates, déduit le statut, et retire un éventuel compteur de présents. */
export function normalizeEvent(event: Partial<Event>, now = new Date()): Event {
  const startDateISO = event.startDateISO ?? event.dateISO ?? "";
  const endDateISO = event.endDateISO ?? startDateISO;
  const rest = { ...(event as Partial<Event> & { participants?: number }) };
  delete rest.participants;
  return {
    ...(rest as Event),
    dateISO: startDateISO,
    startDateISO,
    endDateISO,
    status: statusFromDates(startDateISO, endDateISO, now) ?? event.status ?? "past",
  };
}

export function eventsFromCatalog(now = new Date()): Event[] {
  return (catalog as Partial<Event>[]).map((item) => normalizeEvent(item, now));
}

export function localizeEvent(event: Event, locale: string): Event {
  if (locale !== "en") return event;
  const copy = event.en;
  return {
    ...event,
    name: copy?.name || event.name,
    shortDescription: copy?.shortDescription || event.shortDescription,
    about: copy?.about || event.about,
    city: copy?.city || event.city,
    venue: copy?.venue || event.venue,
    program: copy?.program?.length ? copy.program : event.program,
    gallery: event.gallery?.map((image) => ({
      ...image,
      alt: image.altEn || image.alt,
      caption: image.captionEn || image.caption,
    })),
    links: event.links?.map((link) => ({ ...link, label: link.labelEn || link.label })),
    projects: event.projects?.map((project) => ({
      ...project,
      label: project.labelEn || project.label,
    })),
  };
}

export type SyncPlan = {
  upserts: string[];
  /** Slugs confirmés comme présents, donc supprimés en mode apply. */
  removals: string[];
  /** Slugs retirés du catalogue, à supprimer s'ils sont encore en base. */
  retired: string[];
  /** Lignes de la base qui ne sont ni dans le catalogue ni dans la liste retirée. On n'y touche pas. */
  untouched: string[];
};

export function planEventSync(
  desiredSlugs: readonly string[],
  existingSlugs: readonly string[] | null,
): SyncPlan {
  const desired = new Set(desiredSlugs);
  const retired = RETIRED_EVENT_SLUGS.filter((slug) => !desired.has(slug));
  if (!existingSlugs) {
    return { upserts: [...desiredSlugs], removals: [], retired: [...retired], untouched: [] };
  }
  const existing = new Set(existingSlugs);
  return {
    upserts: [...desiredSlugs],
    removals: retired.filter((slug) => existing.has(slug)),
    retired: [...retired],
    untouched: [...existing].filter((slug) => !desired.has(slug) && !retired.includes(slug as (typeof retired)[number])),
  };
}
