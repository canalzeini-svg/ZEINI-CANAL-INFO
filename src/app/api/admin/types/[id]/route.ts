import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { articleTypes, articles } from "@/db/schema";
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
  if (typeof body?.name === "string") patch.name = body.name.trim();
  if (typeof body?.slug === "string") patch.slug = body.slug.trim();
  if (typeof body?.description === "string") patch.description = body.description.trim();
  if (typeof body?.icon === "string") patch.icon = body.icon.trim();
  if (typeof body?.color === "string") patch.color = body.color.trim();
  if (typeof body?.sortOrder === "number") patch.sortOrder = body.sortOrder;
  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }
  const [row] = await db
    .update(articleTypes)
    .set(patch)
    .where(eq(articleTypes.id, Number(id)))
    .returning();
  return NextResponse.json({ ok: true, type: row ?? null });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const numericId = Number(id);
  await db.update(articles).set({ typeId: null }).where(eq(articles.typeId, numericId));
  await db.delete(articleTypes).where(eq(articleTypes.id, numericId));
  return NextResponse.json({ ok: true });
}
