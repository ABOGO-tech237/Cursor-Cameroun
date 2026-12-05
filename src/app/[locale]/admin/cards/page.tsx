import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listCards, type CardRecord } from "@/lib/cards/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata() {
  const t = await getTranslations("cards.admin");
  return {
    title: t("title"),
    description: t("lead"),
    robots: { index: false, follow: false },
  };
}

function formatWhen(iso: string, locale: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Douala",
  }).format(date);
}

function Row({ card, locale, downloadLabel, badgeLabel }: {
  card: CardRecord;
  locale: string;
  downloadLabel: string;
  badgeLabel: string;
}) {
  return (
    <article className="grid grid-cols-[84px_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-surface-1 p-3">
      {/* Miniature privée, servie par la route admin. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/admin/cards/${card.id}`}
        alt=""
        width={84}
        height={84}
        loading="lazy"
        className="h-[84px] w-[84px] rounded-lg bg-surface-2 object-cover"
      />
      <div className="min-w-0">
        <h2 className="break-words text-base font-semibold tracking-tight text-text">{card.name}</h2>
        <p className="break-words text-sm text-text-2">{card.role}</p>
        <p className="text-sm text-text-2">{badgeLabel}</p>
        <p className="break-words text-sm text-text-2">{card.referralUrl.replace(/^https:\/\//, "")}</p>
        <p className="text-sm text-text-2">{formatWhen(card.createdAt, locale)}</p>
        <p className="mt-2">
          <a
            href={`/api/admin/cards/${card.id}?download=1`}
            className="text-sm font-medium text-text underline decoration-border hover:decoration-text"
          >
            {downloadLabel}
          </a>
        </p>
      </div>
    </article>
  );
}

export default async function AdminCardsPage() {
  const t = await getTranslations("cards.admin");
  const locale = await getLocale();

  let cards: CardRecord[] = [];
  let failed = false;
  try {
    cards = await listCards();
  } catch (error) {
    console.error(error);
    failed = true;
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-text">{t("title")}</h1>
          <p className="mt-2 max-w-xl text-sm text-text-2">{t("lead")}</p>
          <p className="mt-2 text-sm text-text-2">{t("count", { count: cards.length })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Téléchargement d'un zip, pas une page du routeur. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/api/admin/cards/export"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-text px-4 text-sm font-medium text-bg hover:opacity-90"
          >
            {t("downloadAll")}
          </a>
          <Link
            href="/admin/events"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-surface-1 px-4 text-sm font-medium text-text hover:bg-surface-2"
          >
            {t("events")}
          </Link>
        </div>
      </header>

      {failed ? <p className="text-sm font-medium text-text">{t("failed")}</p> : null}
      {cards.length === 0 && !failed ? (
        <p className="rounded-xl border border-border bg-surface-1 px-4 py-5 text-sm text-text-2">{t("empty")}</p>
      ) : null}
      <div className="grid gap-3">
        {cards.map((card) => (
          <Row
            key={card.id}
            card={card}
            locale={locale}
            downloadLabel={t("download")}
            badgeLabel={card.badge === "VOLUNTEER" ? t("volunteer") : t("attendee")}
          />
        ))}
      </div>
    </div>
  );
}
