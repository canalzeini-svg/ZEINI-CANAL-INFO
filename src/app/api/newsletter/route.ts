import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { subscribers } from "@/db/schema";
import { ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await ensureSeeded();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }

  const payload = (body ?? {}) as { email?: string; locale?: string };
  const email = String(payload.email ?? "").trim().toLowerCase();
  const locale = ["FR", "TMQ", "AR"].includes(String(payload.locale)) ? String(payload.locale) : "FR";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Veuillez saisir une adresse e-mail valide." },
      { status: 400 },
    );
  }

  await db.insert(subscribers).values({ email, locale }).onConflictDoNothing();

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subscribers);

  return NextResponse.json({
    ok: true,
    message: "Inscription confirmée au bulletin quotidien de ZEINI CANAL INFO !",
    subscriberCount: count,
  });
}
