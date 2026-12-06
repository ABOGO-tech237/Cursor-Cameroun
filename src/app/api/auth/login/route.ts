import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  createSessionToken,
} from "@/lib/auth";
import { verifyAdminPassword } from "@/lib/auth/admin-password";

export async function POST(request: Request) {
  try {
    const { password } = await request.json();

    if (await verifyAdminPassword(password)) {
      const cookieStore = await cookies();
      cookieStore.set(SESSION_COOKIE, await createSessionToken(), SESSION_COOKIE_OPTIONS);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Mot de passe incorrect" }, { status: 401 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
