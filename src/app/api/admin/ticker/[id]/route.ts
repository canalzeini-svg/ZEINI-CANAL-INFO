import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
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

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const patch: Record<string, unknown> = {};
  if (typeof body?.badge === "string") patch.badge = body.badge.trim();
  if (typeof body?.text === "string") patch.text = body.text.trim();
  if (typeof body?.urgent === "boolean") patch.urgent = body.urgent;
  if (typeof body?.sortOrder === "number") patch.sortOrder = body.sortOrder;
  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }
  const [row] = await db
    .update(tickerItems)
    .set(patch)
    .where(eq(tickerItems.id, Number(id)))
    .returning();
  return NextResponse.json({ ok: true, item: row ?? null });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await db.delete(tickerItems).where(eq(tickerItems.id, Number(id)));
  return NextResponse.json({ ok: true });
}
