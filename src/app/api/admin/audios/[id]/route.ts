import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { audios } from "@/db/schema";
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
  for (const field of [
    "title",
    "rubric",
    "speaker",
    "duration",
    "publishedAt",
    "audioUrl",
    "coverImage",
    "description",
  ]) {
    if (typeof body?.[field] === "string") patch[field] = String(body[field]).trim();
  }
  if (typeof body?.isRadioLive === "boolean") patch.isRadioLive = body.isRadioLive;
  if (typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)) {
    patch.sortOrder = body.sortOrder;
  }
  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }
  const [row] = await db.update(audios).set(patch).where(eq(audios.id, id)).returning();
  return NextResponse.json({ ok: true, audio: row ?? null });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await db.delete(audios).where(eq(audios.id, id));
  return NextResponse.json({ ok: true });
}
