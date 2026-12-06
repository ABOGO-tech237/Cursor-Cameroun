import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getCardPng } from "@/lib/cards/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated(request))) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }

  const { id } = await ctx.params;
  try {
    const png = await getCardPng(id);
    if (!png) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
    const download = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="carte-${id}.png"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
}
