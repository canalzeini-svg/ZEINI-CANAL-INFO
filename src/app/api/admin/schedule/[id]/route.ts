import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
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

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const patch: Record<string, unknown> = {};
  if (typeof body?.timeLabel === "string") patch.timeLabel = body.timeLabel.trim();
  if (typeof body?.title === "string") patch.title = body.title.trim();
  if (typeof body?.description === "string") patch.description = body.description.trim();
  if (typeof body?.sortOrder === "number") patch.sortOrder = body.sortOrder;
  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }
  const [row] = await db
    .update(scheduleItems)
    .set(patch)
    .where(eq(scheduleItems.id, Number(id)))
    .returning();
  return NextResponse.json({ ok: true, item: row ?? null });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await db.delete(scheduleItems).where(eq(scheduleItems.id, Number(id)));
  return NextResponse.json({ ok: true });
}
