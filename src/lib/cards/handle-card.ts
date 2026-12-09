import { clientIp } from "@/lib/security/client-ip";
import { protectPublicForm } from "@/lib/security/form-guard";
import type { RateLimiter } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import {
  cardFieldErrors,
  createCardSchema,
  readCardFields,
  type CardTranslator,
  type CardValidationKey,
} from "@/lib/schemas/card";
import { isPng, MAX_PNG_BYTES } from "@/lib/cards/text";
import { saveCard as saveCardToStore, type CardRecord } from "@/lib/cards/store";

export type CardErrorCode = Exclude<
  CardValidationKey,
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
>;

export type CardHandlerDeps = {
  attemptLimiter: RateLimiter;
  storeLimiter: RateLimiter;
  turnstileSiteKey?: string;
  turnstileSecretKey?: string;
  verifyTurnstile?: (token: string, secret: string, ip: string) => Promise<boolean>;
  saveCard?: (record: CardRecord, png: Buffer) => Promise<void>;
  now?: () => Date;
};

function errorResponse(
  status: number,
  code: CardErrorCode,
  t: CardTranslator,
  init?: { retryAfterSeconds?: number; fieldErrors?: Record<string, string> },
) {
  const headers = new Headers();
  if (init?.retryAfterSeconds) {
    headers.set("Retry-After", String(init.retryAfterSeconds));
  }
  return Response.json(
    {
      code,
      error: init?.fieldErrors
        ? Object.values(init.fieldErrors)[0] || t("invalid")
        : t(code),
      ...(init?.fieldErrors ? { fieldErrors: init.fieldErrors } : {}),
    },
    { status, headers },
  );
}

function formValue(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

/**
 * `POST /api/cards` : garde publique (débit, honeypot, Turnstile), schéma Zod,
 * puis PNG conservé sur le disque du serveur, ou dans un store Blob si celui-ci est configuré.
 */
export async function handleCardPost(
  request: Request,
  t: CardTranslator,
  deps: CardHandlerDeps,
): Promise<Response> {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_PNG_BYTES + 250_000) {
    return errorResponse(413, "tooLarge", t);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(400, "invalid", t);
  }

  const body = {
    name: formValue(form, "name"),
    role: formValue(form, "role"),
    badge: formValue(form, "badge"),
    referral: formValue(form, "referral"),
    hp: formValue(form, "hp"),
    turnstileToken: formValue(form, "turnstileToken"),
  };

  const protection = await protectPublicForm({
    request,
    body,
    limiter: deps.attemptLimiter,
    turnstileSiteKey: deps.turnstileSiteKey,
    turnstileSecretKey: deps.turnstileSecretKey,
    verifyTurnstile: deps.verifyTurnstile ?? verifyTurnstileToken,
  });

  if (protection.action === "reject") {
    return errorResponse(protection.status, protection.code, t, {
      retryAfterSeconds: protection.retryAfterSeconds,
    });
  }
  if (protection.action === "silence") {
    return Response.json({ ok: true });
  }

  const parsed = createCardSchema(t).safeParse(body);
  if (!parsed.success) {
    const fieldErrors = cardFieldErrors(parsed.error);
    return errorResponse(400, "invalid", t, { fieldErrors });
  }

  const image = form.get("image");
  if (!(image instanceof File)) {
    return errorResponse(400, "missingPng", t);
  }
  if (image.size <= 0 || image.size > MAX_PNG_BYTES) {
    return errorResponse(413, "tooLarge", t);
  }
  const bytes = new Uint8Array(await image.arrayBuffer());
  if (!isPng(bytes)) {
    return errorResponse(400, "notPng", t);
  }

  const storeSlot = deps.storeLimiter.check(clientIp(request));
  if (!storeSlot.ok) {
    return errorResponse(429, "rateLimited", t, {
      retryAfterSeconds: storeSlot.retryAfterSeconds,
    });
  }

  const fields = readCardFields(body);
  const record: CardRecord = {
    id: crypto.randomUUID(),
    name: fields.name,
    role: fields.role,
    badge: fields.badge,
    referralUrl: fields.referralUrl,
    createdAt: (deps.now ?? (() => new Date()))().toISOString(),
  };

  try {
    await (deps.saveCard ?? saveCardToStore)(record, Buffer.from(bytes));
    return Response.json({ ok: true, id: record.id });
  } catch (error) {
    console.error(error);
    return errorResponse(503, "storeFailed", t);
  }
}
