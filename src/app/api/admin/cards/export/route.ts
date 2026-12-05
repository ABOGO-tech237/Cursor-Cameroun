import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getCardPng, listCards } from "@/lib/cards/store";
import { slugify } from "@/lib/cards/text";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isAuthenticated(request))) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }

  const cards = await listCards();
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  zip.file("manifest.json", JSON.stringify(cards, null, 2));
  for (const card of cards) {
    const png = await getCardPng(card.id);
    if (!png) continue;
    const stamp = card.createdAt.slice(0, 16).replace(/[^\d]/g, "");
    zip.file(
      `cartes/${stamp}-${slugify(card.name)}-${card.badge.toLowerCase()}-${card.id.slice(0, 8)}.png`,
      png,
    );
  }
  const data = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  const copy = new ArrayBuffer(data.byteLength);
  new Uint8Array(copy).set(data);
  return new NextResponse(copy, {
    headers: {
      "Content-Type": "application/zip",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="cartes-meetup-douala.zip"',
    },
  });
}
