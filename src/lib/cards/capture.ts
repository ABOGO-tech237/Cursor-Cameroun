export async function captureCard(doc: Document) {
  const card = doc.querySelector(".card") as HTMLElement | null;
  if (!card) throw new Error("Carte introuvable.");
  if (doc.fonts?.ready) await doc.fonts.ready;
  const images = [...card.querySelectorAll("img")];
  await Promise.all(
    images.map(async (img) => {
      if (img.complete && img.naturalWidth > 0) return;
      try {
        await img.decode();
      } catch {
        // Une image absente est déjà bloquée avant la capture.
      }
    }),
  );
  const { toPng } = await import("html-to-image");
  const dataUrl = await toPng(card, {
    pixelRatio: 1,
    width: 1080,
    height: 1080,
    canvasWidth: 1080,
    canvasHeight: 1080,
    cacheBust: false,
    backgroundColor: "#fbfaf7",
  });
  return sharpenQr(doc, card, dataUrl);
}

async function sharpenQr(doc: Document, card: HTMLElement, dataUrl: string) {
  const qr = doc.getElementById("qr") as HTMLImageElement | null;
  if (!qr || !qr.naturalWidth) return dataUrl;
  const canvas = doc.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  const base = new Image();
  base.src = dataUrl;
  await base.decode();
  ctx.drawImage(base, 0, 0, 1080, 1080);
  const qrRect = qr.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const x = qrRect.left - cardRect.left;
  const y = qrRect.top - cardRect.top;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, x, y, qrRect.width, qrRect.height);
  return canvas.toDataURL("image/png");
}
