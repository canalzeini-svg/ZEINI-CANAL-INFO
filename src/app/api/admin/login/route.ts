import { NextResponse } from "next/server";
import { currentAdmin, loginAdmin } from "@/lib/admin-auth";
import { describeError } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await currentAdmin();
  return NextResponse.json({ ok: true, authenticated: admin !== null, admin });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }
  const payload = (body ?? {}) as { email?: string; password?: string };
  try {
    const admin = await loginAdmin(String(payload.email ?? ""), String(payload.password ?? ""));
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Email ou mot de passe incorrect." },
        { status: 401 },
      );
    }
    return NextResponse.json({ ok: true, admin });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: `Connexion impossible : ${describeError(error)}` },
      { status: 503 },
    );
  }
}
