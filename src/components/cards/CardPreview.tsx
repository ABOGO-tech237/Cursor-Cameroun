"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { captureCard } from "@/lib/cards/capture";
import { paintCard, type CardView } from "@/components/cards/card-dom";

export type CardPreviewHandle = {
  capture: () => Promise<string>;
};

type Props = CardView;

export const CardPreview = forwardRef<CardPreviewHandle, Props>(function CardPreview(props, ref) {
  const t = useTranslations("cards");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [ready, setReady] = useState(false);
  const [scale, setScale] = useState(0.34);

  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(width / 1080);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const mark = () => {
      const doc = iframe.contentDocument;
      if (!doc?.getElementById("meetup-card")) return;
      paintCard(doc, propsRef.current);
      setReady(true);
    };
    iframe.addEventListener("load", mark);
    mark();
    return () => iframe.removeEventListener("load", mark);
  }, []);

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !ready) return;
    paintCard(doc, props);
  }, [props, ready]);

  useImperativeHandle(ref, () => ({
    capture: async () => {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) throw new Error(t("previewNotReady"));
      paintCard(doc, propsRef.current);
      return captureCard(doc);
    },
  }), [t]);

  return (
    <div ref={slotRef} className="relative w-full min-w-0 overflow-hidden rounded-xl border border-border bg-[#fbfaf7]">
      <div className="relative w-full overflow-hidden" style={{ height: Math.round(1080 * scale) }}>
        <iframe
          ref={iframeRef}
          src="/i-will-be-here/card-shell.html"
          title={t("previewFrame")}
          scrolling="no"
          className="pointer-events-none absolute left-0 top-0 border-0 bg-[#fbfaf7]"
          onLoad={() => {
            const doc = iframeRef.current?.contentDocument;
            if (!doc?.getElementById("meetup-card")) return;
            paintCard(doc, propsRef.current);
            setReady(true);
          }}
          style={{
            width: 1080,
            height: 1080,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        />
      </div>
      {ready ? null : (
        <p className="absolute inset-0 m-0 grid place-items-center bg-[#fbfaf7] text-sm text-[#5b5b66]">
          {t("previewWait")}
        </p>
      )}
    </div>
  );
});
