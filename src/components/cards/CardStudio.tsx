"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CardPreview, type CardPreviewHandle } from "@/components/cards/CardPreview";
import { PhotoCropper } from "@/components/cards/PhotoCropper";
import {
  InvisibleTurnstile,
  isTurnstileSiteKeyConfigured,
  type InvisibleTurnstileHandle,
} from "@/components/InvisibleTurnstile";
import { BASE_URL, COPY, type Badge } from "@/lib/cards/copy";
import { makeQr } from "@/lib/cards/qr";
import { displayText, normalizeUserText, parseReferral, slugify, NAME_MAX, ROLE_MAX } from "@/lib/cards/text";
import { cardFieldErrors, createCardSchema, type CardValidationKey } from "@/lib/schemas/card";
import { LOCALE_HEADER } from "@/lib/i18n/request-locale";
import { HONEYPOT_FIELD, TURNSTILE_TOKEN_FIELD } from "@/lib/security/fields";

const ERROR_CODES = new Set<CardValidationKey>([
  "invalid",
  "rateLimited",
  "turnstile",
  "unavailable",
  "tooLarge",
  "notPng",
  "missingPng",
  "storeFailed",
]);

function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function inputClass(invalid: boolean) {
  return [
    "h-12 w-full rounded-md border bg-bg px-3 text-base text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-text",
    invalid ? "border-text" : "border-border",
  ].join(" ");
}

export function CardStudio() {
  const t = useTranslations("cards");
  const tErrors = useTranslations("cards.errors");
  const locale = useLocale();
  const previewRef = useRef<CardPreviewHandle>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const turnstileRef = useRef<InvisibleTurnstileHandle>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [badge, setBadge] = useState<Badge>("ATTENDEE");
  const [referral, setReferral] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pendingFile, setPendingFile] = useState<{ blob: Blob; filename: string } | null>(null);
  const onPhoto = useCallback((url: string | null) => setPhotoUrl(url), []);

  const schema = useMemo(
    () => createCardSchema((key) => tErrors(key)),
    [tErrors],
  );

  const parsed = useMemo(() => parseReferral(referral), [referral]);
  const link = parsed.ok
    ? parsed
    : { url: BASE_URL, label: BASE_URL.slice("https://".length) };

  useEffect(() => {
    let cancel = false;
    void makeQr(link.url).then((url) => {
      if (!cancel) setQrDataUrl(url);
    });
    return () => {
      cancel = true;
    };
  }, [link.url]);

  function fields() {
    return {
      name: normalizeUserText(name),
      role: normalizeUserText(role),
      badge,
      referral: referral.trim(),
    };
  }

  async function buildFile() {
    const result = schema.safeParse({ name, role, badge, referral });
    if (!result.success) {
      setFieldErrors(cardFieldErrors(result.error));
      throw new Error(tErrors("invalid"));
    }
    setFieldErrors({});
    if (!photoUrl) throw new Error(t("needPhoto"));
    const preview = previewRef.current;
    if (!preview) throw new Error(t("previewNotReady"));
    const dataUrl = await preview.capture();
    const blob = await (await fetch(dataUrl)).blob();
    const filename = `i-will-be-here-${slugify(name)}.png`;
    return { blob, filename };
  }

  async function storeCard(blob: Blob, filename: string) {
    let turnstileToken = "";
    if (isTurnstileSiteKeyConfigured()) {
      try {
        turnstileToken = (await turnstileRef.current?.execute()) ?? "";
      } catch {
        throw new Error(tErrors("turnstile"));
      }
      if (!turnstileToken) throw new Error(tErrors("turnstile"));
    }

    const body = new FormData();
    const current = fields();
    body.set("name", current.name);
    body.set("role", current.role);
    body.set("badge", current.badge);
    body.set("referral", current.referral);
    body.set(HONEYPOT_FIELD, honeypotRef.current?.value ?? "");
    body.set(TURNSTILE_TOKEN_FIELD, turnstileToken);
    body.set("image", blob, filename);

    const response = await fetch("/api/cards", {
      method: "POST",
      headers: { [LOCALE_HEADER]: locale },
      body,
    });
    const payload = (await response.json().catch(() => null)) as {
      code?: string;
      error?: string;
      fieldErrors?: Record<string, string>;
    } | null;
    if (!response.ok) {
      if (payload?.fieldErrors) setFieldErrors(payload.fieldErrors);
      const code = payload?.code;
      if (code && ERROR_CODES.has(code as CardValidationKey)) {
        throw new Error(tErrors(code as CardValidationKey));
      }
      throw new Error(payload?.error || tErrors("storeFailed"));
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setOk("");
    setPendingFile(null);
    setBusy(true);
    try {
      const file = await buildFile();
      setPendingFile(file);
      try {
        await storeCard(file.blob, file.filename);
        setOk(t("stored"));
        setPendingFile(null);
      } catch (storeError) {
        const message = storeError instanceof Error ? storeError.message : tErrors("storeFailed");
        setError(t("storeFailedDownload", { message }));
      }
      saveFile(file.blob, file.filename);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tErrors("invalid"));
    } finally {
      setBusy(false);
    }
  }

  async function retryStore() {
    if (!pendingFile) return;
    setBusy(true);
    setError("");
    try {
      await storeCard(pendingFile.blob, pendingFile.filename);
      setOk(t("storedOnly"));
      setPendingFile(null);
    } catch (storeError) {
      setError(storeError instanceof Error ? storeError.message : tErrors("storeFailed"));
    } finally {
      setBusy(false);
    }
  }

  const shownName = displayText(name);
  const shownRole = displayText(role);

  return (
    <form
      className="relative grid gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start lg:gap-x-10"
      onSubmit={onSubmit}
      noValidate
    >
      <div className="pointer-events-none absolute h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={HONEYPOT_FIELD}>HP</label>
        <input
          ref={honeypotRef}
          id={HONEYPOT_FIELD}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      <div className="flex flex-col gap-5 lg:col-start-1 lg:row-start-1">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="full-name" className="text-sm font-medium text-text">
            {t("name")}
          </label>
          <input
            id="full-name"
            name="fullName"
            autoComplete="name"
            maxLength={NAME_MAX}
            required
            value={name}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("namePlaceholder")}
            className={inputClass(Boolean(fieldErrors.name))}
          />
          {fieldErrors.name ? <p className="text-sm font-medium text-text">{fieldErrors.name}</p> : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="job" className="text-sm font-medium text-text">
            {t("role")}
          </label>
          <input
            id="job"
            name="job"
            maxLength={ROLE_MAX}
            required
            value={role}
            aria-invalid={Boolean(fieldErrors.role)}
            onChange={(event) => setRole(event.target.value)}
            placeholder={t("rolePlaceholder")}
            className={inputClass(Boolean(fieldErrors.role))}
          />
          {fieldErrors.role ? <p className="text-sm font-medium text-text">{fieldErrors.role}</p> : null}
          <p className="text-sm text-text-2">{t("roleHint")}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">{t("photo")}</span>
          <PhotoCropper onImage={onPhoto} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="referral" className="text-sm font-medium text-text">
            {t("referral")} <span className="font-normal text-text-2">{t("optional")}</span>
          </label>
          <input
            id="referral"
            name="referral"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={referral}
            aria-invalid={referral.trim().length > 0 && !parsed.ok}
            onChange={(event) => setReferral(event.target.value)}
            placeholder={t("referralPlaceholder")}
            className={inputClass(referral.trim().length > 0 && !parsed.ok)}
          />
          {referral.trim() && !parsed.ok ? (
            <p className="text-sm font-medium text-text">{fieldErrors.referral || tErrors("referral")}</p>
          ) : null}
          <p className="text-sm text-text-2">
            {t("referralHint")} {t("referralPreview", { label: link.label })}
          </p>
        </div>

        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="text-sm font-medium text-text">{t("badge")}</legend>
          <div className="grid grid-cols-2 gap-2">
            <label
              className={[
                "choice grid min-h-16 cursor-pointer content-center gap-0.5 rounded-xl border px-3 py-2 text-sm font-medium text-text",
                badge === "ATTENDEE" ? "border-text bg-surface-2" : "border-border bg-surface-1",
              ].join(" ")}
            >
              <input
                className="sr-only"
                type="radio"
                name="badge"
                value="ATTENDEE"
                checked={badge === "ATTENDEE"}
                onChange={() => setBadge("ATTENDEE")}
              />
              {t("attendee")}
              <small className="text-xs font-semibold tracking-widest text-text-2">ATTENDEE</small>
            </label>
            <label
              className={[
                "choice grid min-h-16 cursor-pointer content-center gap-0.5 rounded-xl border px-3 py-2 text-sm font-medium text-text",
                badge === "VOLUNTEER" ? "border-text bg-surface-2" : "border-border bg-surface-1",
              ].join(" ")}
            >
              <input
                className="sr-only"
                type="radio"
                name="badge"
                value="VOLUNTEER"
                checked={badge === "VOLUNTEER"}
                onChange={() => setBadge("VOLUNTEER")}
              />
              {t("volunteer")}
              <small className="text-xs font-semibold tracking-widest text-text-2">VOLUNTEER</small>
            </label>
          </div>
        </fieldset>
      </div>

      <div className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <h2 className="mb-3 text-lg font-semibold tracking-tight text-text">{t("preview")}</h2>
        <CardPreview
          ref={previewRef}
          name={shownName}
          role={shownRole}
          badge={badge}
          photoUrl={photoUrl}
          qrDataUrl={qrDataUrl}
          linkLabel={link.label}
        />
      </div>

      <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-2">
        {error ? (
          <p className="text-sm font-medium text-text" role="alert">
            {error}
          </p>
        ) : null}
        {ok ? (
          <p className="text-sm font-medium text-text" role="status">
            {ok}
          </p>
        ) : null}
        {pendingFile ? (
          <button
            type="button"
            className="inline-flex min-h-12 items-center justify-center rounded-md border border-border bg-surface-1 px-4 text-sm font-medium text-text hover:bg-surface-2 disabled:opacity-60"
            onClick={retryStore}
            disabled={busy}
          >
            {t("retry")}
          </button>
        ) : null}
        <button
          type="submit"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-md bg-text px-4 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60"
          disabled={busy}
        >
          {busy ? t("submitting") : t("submit")}
        </button>
        <p className="text-sm text-text-2">{t("keep")}</p>
        <p className="text-sm text-text-2">{COPY.footer}</p>
        <InvisibleTurnstile ref={turnstileRef} />
      </div>
    </form>
  );
}
