import { getTranslations } from "next-intl/server";
import { CardStudio } from "@/components/cards/CardStudio";
import { BASE_URL } from "@/lib/cards/copy";

export async function generateMetadata() {
  const t = await getTranslations("cards");
  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      title: t("title"),
      description: t("description"),
    },
  };
}

export default async function IWillBeHerePage() {
  const t = await getTranslations("cards");

  return (
    <div className="flex flex-col gap-8">
      <header className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight text-text md:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-lg leading-8 text-text-2">{t("lead")}</p>
        <p className="mt-3 text-sm font-medium text-text">
          {t("when")}{" "}
          <a
            href={BASE_URL}
            className="underline decoration-border hover:decoration-text"
          >
            {t("register")}
          </a>
        </p>
      </header>
      <CardStudio />
    </div>
  );
}
