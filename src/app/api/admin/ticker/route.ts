import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { tickerItems } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

async function guard() {
  try {
    await requireAdmin();
    await ensureSeeded();
    return null;
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      { ok: false, error: message === "unauthorized" ? "Non autorisé." : message },
      { status: message === "unauthorized" ? 401 : 503 },
    );
  }
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const rows = await db.select().from(tickerItems).orderBy(asc(tickerItems.sortOrder));
  return NextResponse.json({ ok: true, ticker: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = String(body?.text ?? "").trim();
  if (!text) {
    return NextResponse.json({ ok: false, error: "Le texte du flash est requis." }, { status: 400 });
  }
  const [row] = await db
    .insert(tickerItems)
    .values({
      badge: String(body?.badge ?? "FLASH").trim(),
      urgent: Boolean(body?.urgent),
      text,
      sortOrder: Number(body?.sortOrder ?? 99) || 99,
    })
    .returning();
  return NextResponse.json({ ok: true, item: row ?? null });
}
