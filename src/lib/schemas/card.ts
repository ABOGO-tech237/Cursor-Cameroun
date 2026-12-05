import { z } from "zod";
import {
  NAME_MAX,
  ROLE_MAX,
  cardTextIssue,
  normalizeUserText,
  parseBadge,
  parseReferral,
  type CardTextIssue,
} from "@/lib/cards/text";
import type { Badge } from "@/lib/cards/copy";

export type CardValidationKey =
  | "nameRequired"
  | "nameShort"
  | "nameLong"
  | "nameLetters"
  | "roleRequired"
  | "roleShort"
  | "roleLong"
  | "roleLetters"
  | "forbidden"
  | "badge"
  | "referral"
  | "invalid"
  | "rateLimited"
  | "turnstile"
  | "unavailable"
  | "tooLarge"
  | "notPng"
  | "missingPng"
  | "storeFailed";

export type CardTranslator = (key: CardValidationKey) => string;

const ISSUE_SUFFIX: Record<CardTextIssue, string> = {
  required: "Required",
  short: "Short",
  long: "Long",
  letters: "Letters",
  forbidden: "Forbidden",
};

function textKey(field: "name" | "role", issue: CardTextIssue): CardValidationKey {
  if (issue === "forbidden") return "forbidden";
  return `${field}${ISSUE_SUFFIX[issue]}` as CardValidationKey;
}

export type CardFieldInput = {
  name: string;
  role: string;
  badge: string;
  referral: string;
};

export type CardFields = {
  name: string;
  role: string;
  badge: Badge;
  referralUrl: string;
  referralLabel: string;
};

/**
 * Schéma unique des champs écrits sur la carte.
 * Les messages viennent de next-intl, côté formulaire et côté `POST /api/cards`.
 */
export function createCardSchema(t: CardTranslator) {
  return z
    .object({
      name: z.string(),
      role: z.string(),
      badge: z.string(),
      referral: z.string(),
    })
    .superRefine((value, ctx) => {
      const nameIssue = cardTextIssue(value.name, NAME_MAX);
      if (nameIssue) {
        ctx.addIssue({
          code: "custom",
          path: ["name"],
          message: t(textKey("name", nameIssue)),
        });
      }
      const roleIssue = cardTextIssue(value.role, ROLE_MAX);
      if (roleIssue) {
        ctx.addIssue({
          code: "custom",
          path: ["role"],
          message: t(textKey("role", roleIssue)),
        });
      }
      if (!parseBadge(value.badge)) {
        ctx.addIssue({ code: "custom", path: ["badge"], message: t("badge") });
      }
      if (!parseReferral(value.referral).ok) {
        ctx.addIssue({ code: "custom", path: ["referral"], message: t("referral") });
      }
    });
}

export function cardFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export function readCardFields(input: CardFieldInput): CardFields {
  const badge = parseBadge(input.badge);
  const referral = parseReferral(input.referral);
  if (!badge || !referral.ok) {
    throw new Error("Champs de carte invalides.");
  }
  return {
    name: normalizeUserText(input.name),
    role: normalizeUserText(input.role),
    badge,
    referralUrl: referral.url,
    referralLabel: referral.label,
  };
}
