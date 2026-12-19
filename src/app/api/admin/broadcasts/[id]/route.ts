import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { broadcasts } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";
import { getAutoThumbnailForVideoUrl } from "@/lib/media-embed";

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
    "showName",
    "duration",
    "publishedAt",
    "viewers",
    "presenter",
    "rubric",
    "thumbnail",
    "videoUrl",
    "audioUrl",
    "summary",
  ]) {
    if (typeof body?.[field] === "string") patch[field] = String(body[field]).trim();
  }
  if (!patch.thumbnail && typeof patch.videoUrl === "string" && patch.videoUrl) {
    const autoThumb = getAutoThumbnailForVideoUrl(patch.videoUrl);
    if (autoThumb) patch.thumbnail = autoThumb;
  }
  if (typeof body?.isLive === "boolean") patch.isLive = body.isLive;
  if (Array.isArray(body?.keyPoints)) patch.keyPoints = body.keyPoints;
  if (typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)) {
    patch.sortOrder = body.sortOrder;
  }
  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }
  const [row] = await db.update(broadcasts).set(patch).where(eq(broadcasts.id, id)).returning();
  return NextResponse.json({ ok: true, broadcast: row ?? null });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await db.delete(broadcasts).where(eq(broadcasts.id, id));
  return NextResponse.json({ ok: true });
}
