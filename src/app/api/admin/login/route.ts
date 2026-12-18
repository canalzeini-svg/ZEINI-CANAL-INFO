import { NextResponse } from "next/server";
import { checkPassword, isAdmin, setAdminCookie } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, authenticated: await isAdmin() });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }
  const password = String((body as { password?: string })?.password ?? "");
  if (!checkPassword(password)) {
    return NextResponse.json({ ok: false, error: "Mot de passe incorrect." }, { status: 401 });
  }
  await setAdminCookie();
  return NextResponse.json({ ok: true });
}
