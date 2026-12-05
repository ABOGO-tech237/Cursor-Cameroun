"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  alreadyPortrait,
  chooseCrop,
  coverCrop,
  panCrop,
  zoomCrop,
  type Box,
  type Crop,
} from "@/lib/cards/crop";
import { MAX_PHOTO_BYTES } from "@/lib/cards/text";

type Props = {
  onImage: (url: string | null) => void;
};

async function bitmapToUrl(bitmap: ImageBitmap, width: number, height: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("blob");
  return URL.createObjectURL(blob);
}

async function loadSource(file: File) {
  const bitmap = await createImageBitmap(file);
  const edge = Math.max(bitmap.width, bitmap.height);
  const scale = edge > 1800 ? 1800 / edge : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const url = await bitmapToUrl(bitmap, width, height, scale === 1 ? 0.95 : 0.92);
  bitmap.close();
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

async function detectFace(img: HTMLImageElement): Promise<Box | null> {
  const Detector = window.FaceDetector;
  if (!Detector) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const detector = new Detector({ fastMode: true, maxDetectedFaces: 5 });
    const faces = await detector.detect(canvas);
    if (!faces.length) return null;
    faces.sort(
      (a, b) => b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height,
    );
    const box = faces[0].boundingBox;
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  } catch {
    return null;
  }
}

function exportCrop(img: HTMLImageElement, crop: Crop) {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 924;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, 800, 924);
  return canvas.toDataURL("image/jpeg", 0.93);
}

export function PhotoCropper({ onImage }: Props) {
  const t = useTranslations("cards");
  const inputId = useId();
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; sw: number } | null>(null);
  const sourceUrl = useRef<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [base, setBase] = useState<Crop | null>(null);
  const [note, setNote] = useState(t("photoHint"));
  const [error, setError] = useState("");
  const [frameW, setFrameW] = useState(280);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setFrameW(el.clientWidth || 280);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [img]);

  useEffect(() => {
    if (!img || !crop) {
      onImage(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const url = exportCrop(img, crop);
      if (url) onImage(url);
    }, 40);
    return () => window.clearTimeout(timer);
  }, [img, crop, onImage]);

  useEffect(() => {
    return () => {
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
    };
  }, []);

  async function onFile(file: File | undefined) {
    setError("");
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setError(t("photoTooBig"));
      return;
    }
    setNote(t("photoReading"));
    try {
      const next = await loadSource(file);
      if (Math.min(next.naturalWidth, next.naturalHeight) < 240) {
        URL.revokeObjectURL(next.src);
        setError(t("photoTooSmall"));
        setNote(t("photoHint"));
        return;
      }
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
      sourceUrl.current = next.src;
      setNote(t("photoFace"));
      const face = await detectFace(next);
      const chosen = chooseCrop(next.naturalWidth, next.naturalHeight, face);
      setImg(next);
      setCrop(chosen);
      setBase(chosen);
      if (alreadyPortrait(next.naturalWidth, next.naturalHeight)) {
        setNote(t("photoPortrait"));
      } else if (face) {
        setNote(t("photoDetected"));
      } else if (window.FaceDetector) {
        setNote(t("photoNone"));
      } else {
        setNote(t("photoManual"));
      }
    } catch {
      setError(t("photoUnreadable"));
      setNote(t("photoHint"));
    }
  }

  function panBy(dxFrame: number, dyFrame: number) {
    if (!img || !crop || !frameW) return;
    const srcPerPx = crop.sw / frameW;
    setCrop(panCrop(crop, img.naturalWidth, img.naturalHeight, -dxFrame * srcPerPx, -dyFrame * srcPerPx));
  }

  function zoomTo(nextZoom: number) {
    if (!img || !crop) return;
    const cover = coverCrop(img.naturalWidth, img.naturalHeight);
    setCrop(zoomCrop(crop, img.naturalWidth, img.naturalHeight, cover.sw / nextZoom));
  }

  const zoom = img && crop ? coverCrop(img.naturalWidth, img.naturalHeight).sw / crop.sw : 1;

  return (
    <div className="grid gap-2">
      <label
        className="inline-flex min-h-12 w-fit cursor-pointer items-center justify-center rounded-md border border-border bg-surface-1 px-4 text-sm font-medium text-text hover:bg-surface-2 focus-within:ring-2 focus-within:ring-text"
        htmlFor={inputId}
      >
        {img ? t("changePhoto") : t("choosePhoto")}
      </label>
      <input
        id={inputId}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          void onFile(file);
          event.target.value = "";
        }}
      />
      <p className="text-sm text-text-2">{note}</p>
      {error ? <p className="text-sm font-medium text-text">{error}</p> : null}
      {img && crop ? (
        <>
          <div
            ref={frameRef}
            className="relative aspect-[400/462] w-full max-w-[320px] cursor-grab touch-none overflow-hidden rounded-xl border border-border bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            role="application"
            tabIndex={0}
            aria-label={t("cropLabel")}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
              if (pointers.current.size === 2 && crop) {
                const [a, b] = [...pointers.current.values()];
                pinch.current = {
                  distance: Math.hypot(a.x - b.x, a.y - b.y),
                  sw: crop.sw,
                };
              }
            }}
            onPointerMove={(event) => {
              const prev = pointers.current.get(event.pointerId);
              if (!prev) return;
              pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
              if (pointers.current.size === 2 && pinch.current && img && crop) {
                const [a, b] = [...pointers.current.values()];
                const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
                const nextSw = pinch.current.sw * (pinch.current.distance / distance);
                setCrop(zoomCrop(crop, img.naturalWidth, img.naturalHeight, nextSw));
                return;
              }
              panBy(event.clientX - prev.x, event.clientY - prev.y);
            }}
            onPointerUp={(event) => {
              pointers.current.delete(event.pointerId);
              if (pointers.current.size < 2) pinch.current = null;
            }}
            onPointerCancel={(event) => {
              pointers.current.delete(event.pointerId);
              pinch.current = null;
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 24 : 10;
              if (event.key === "ArrowLeft") panBy(step, 0);
              else if (event.key === "ArrowRight") panBy(-step, 0);
              else if (event.key === "ArrowUp") panBy(0, step);
              else if (event.key === "ArrowDown") panBy(0, -step);
              else if (event.key === "+" || event.key === "=") zoomTo(Math.min(4, zoom + 0.15));
              else if (event.key === "-" || event.key === "_") zoomTo(Math.max(1, zoom - 0.15));
              else return;
              event.preventDefault();
            }}
          >
            {/* Le cadrage est un canvas interactif, pas une image de contenu. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.src}
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                maxWidth: "none",
                width: img.naturalWidth * (frameW / crop.sw),
                height: img.naturalHeight * (frameW / crop.sw),
                left: -crop.sx * (frameW / crop.sw),
                top: -crop.sy * (frameW / crop.sw),
              }}
            />
          </div>
          <label className="grid max-w-[320px] gap-1.5 text-sm font-medium text-text" htmlFor={`${inputId}-zoom`}>
            {t("zoom")}
            <input
              id={`${inputId}-zoom`}
              type="range"
              min={1}
              max={4}
              step={0.01}
              value={Math.min(4, Math.max(1, zoom))}
              onChange={(event) => zoomTo(Number(event.target.value))}
              className="w-full accent-text"
            />
          </label>
          {base ? (
            <button
              type="button"
              className="w-fit text-sm font-medium text-text underline decoration-border hover:decoration-text"
              onClick={() => setCrop(base)}
            >
              {t("resetCrop")}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
