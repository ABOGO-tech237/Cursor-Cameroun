import { getTranslations } from "next-intl/server";
import { handleCardPost } from "@/lib/cards/handle-card";
import { resolveRequestLocale } from "@/lib/i18n/request-locale";
import { cardAttemptRateLimiter, cardStoreRateLimiter } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const locale = resolveRequestLocale(request);
  const t = await getTranslations({ locale, namespace: "cards.errors" });

  return handleCardPost(request, (key) => t(key), {
    attemptLimiter: cardAttemptRateLimiter,
    storeLimiter: cardStoreRateLimiter,
    turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY,
  });
}
