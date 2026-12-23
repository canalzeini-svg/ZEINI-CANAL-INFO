import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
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

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const rows = await db.select().from(broadcasts).orderBy(asc(broadcasts.sortOrder));
  return NextResponse.json({ ok: true, broadcasts: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = String(body?.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: "Le titre de la vidéo / émission est requis." }, { status: 400 });
  }

  const videoUrl = String(body?.videoUrl ?? "").trim();
  const audioUrl = String(body?.audioUrl ?? "").trim();
  const rawThumb = String(body?.thumbnail ?? "").trim();
  const thumbnail = rawThumb || (videoUrl ? getAutoThumbnailForVideoUrl(videoUrl) ?? "" : "");

  const isLive = Boolean(body?.isLive);
  const rawOrder = body?.sortOrder;
  const parsedOrder =
    rawOrder !== undefined && rawOrder !== null && String(rawOrder).trim() !== ""
      ? Number(rawOrder)
      : NaN;

  const [row] = await db
    .insert(broadcasts)
    .values({
      id: `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      showName: String(body?.showName ?? "").trim() || "ZEINI CANAL INFO",
      duration: String(body?.duration ?? "").trim() || (isLive ? "EN DIRECT" : "VIDÉO HD"),
      publishedAt: String(body?.publishedAt ?? "").trim() || "À l'instant",
      isLive,
      viewers: String(body?.viewers ?? "").trim() || "1080p HD",
      presenter: String(body?.presenter ?? "").trim() || "Rédaction ZEINI CANAL INFO",
      rubric: String(body?.rubric ?? "").trim() || "Actualité locale",
      thumbnail,
      videoUrl,
      audioUrl,
      summary: String(body?.summary ?? "").trim(),
      keyPoints: Array.isArray(body?.keyPoints) ? (body.keyPoints as string[]) : [],
      sortOrder: Number.isFinite(parsedOrder) ? parsedOrder : isLive ? 0 : 1,
    })
    .returning();
  return NextResponse.json({ ok: true, broadcast: row ?? null });
}
