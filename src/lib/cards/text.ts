import { BASE_URL, type Badge } from "./copy";

export const MAX_PNG_BYTES = 3_500_000;
export const MAX_PHOTO_BYTES = 8_000_000;
export const NAME_MAX = 80;
export const ROLE_MAX = 60;

const DASHES = /[\u2014\u2013]/g;

export function normalizeUserText(input: string) {
  return input.replace(DASHES, "-").replace(/\s+/g, " ").trim();
}

export function displayText(input: string) {
  return normalizeUserText(input).replace(/'/g, "\u2019");
}

/** Formulations interdites sur la carte et dans les champs qui y sont repris. */
export function forbiddenUserText(input: string): "formulation" | null {
  if (/spacexai/i.test(input)) return "formulation";
  if (/spacex(?!si)/i.test(input)) return "formulation";
  if (/officiel/i.test(input) || /official/i.test(input)) return "formulation";
  return null;
}

export type CardTextIssue = "required" | "short" | "long" | "letters" | "forbidden";

export function cardTextIssue(raw: string, max: number): CardTextIssue | null {
  const value = normalizeUserText(raw);
  if (!value) return "required";
  if (value.length < 2) return "short";
  if (value.length > max) return "long";
  if (!/\p{L}/u.test(value)) return "letters";
  if (forbiddenUserText(value)) return "forbidden";
  return null;
}

export type Referral =
  | { ok: true; url: string; label: string }
  | { ok: false };

export function parseReferral(raw: string): Referral {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: true,
      url: BASE_URL,
      label: BASE_URL.slice("https://".length),
    };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false };
  }

  const pathOk = url.pathname === "/spacexai-b7hw" || url.pathname === "/spacexai-b7hw/";
  if (
    url.protocol !== "https:" ||
    url.hostname !== "luma.com" ||
    url.username ||
    url.password ||
    !trimmed.startsWith(BASE_URL) ||
    !pathOk
  ) {
    return { ok: false };
  }

  const exact = url.toString();
  return { ok: true, url: exact, label: exact.slice("https://".length) };
}

export function parseBadge(value: string): Badge | null {
  if (value === "ATTENDEE" || value === "VOLUNTEER") return value;
  return null;
}

export function slugify(name: string) {
  const slug = normalizeUserText(name)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "carte";
}

export function initialsFor(name: string) {
  const parts = normalizeUserText(name).split(" ").filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function isPng(buf: Uint8Array) {
  return (
    buf.length > 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}
