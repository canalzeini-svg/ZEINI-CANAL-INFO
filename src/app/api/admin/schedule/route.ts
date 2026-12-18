import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { scheduleItems } from "@/db/schema";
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
  const rows = await db.select().from(scheduleItems).orderBy(asc(scheduleItems.sortOrder));
  return NextResponse.json({ ok: true, schedule: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = String(body?.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: "Le titre du programme est requis." }, { status: 400 });
  }
  const [row] = await db
    .insert(scheduleItems)
    .values({
      timeLabel: String(body?.timeLabel ?? "🕒 --:--").trim(),
      title,
      description: String(body?.description ?? "").trim(),
      sortOrder: Number(body?.sortOrder ?? 99) || 99,
    })
    .returning();
  return NextResponse.json({ ok: true, item: row ?? null });
}
