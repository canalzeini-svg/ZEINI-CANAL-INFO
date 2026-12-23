import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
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

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const rows = await db
    .select()
    .from(audios)
    .orderBy(desc(audios.isRadioLive), asc(audios.sortOrder), desc(audios.createdAt));
  return NextResponse.json({ ok: true, audios: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = String(body?.title ?? "").trim();
  const audioUrl = String(body?.audioUrl ?? "").trim();

  if (!title) {
    return NextResponse.json({ ok: false, error: "Le titre de l'audio est requis." }, { status: 400 });
  }
  if (!audioUrl) {
    return NextResponse.json(
      { ok: false, error: "Importez un fichier audio (MP3, MP4/M4A, WAV…) ou collez un lien audio." },
      { status: 400 },
    );
  }

  const isRadioLive = Boolean(body?.isRadioLive);
  const rawOrder = body?.sortOrder;
  const parsedOrder =
    rawOrder !== undefined && rawOrder !== null && String(rawOrder).trim() !== ""
      ? Number(rawOrder)
      : NaN;

  const [row] = await db
    .insert(audios)
    .values({
      id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      rubric: String(body?.rubric ?? "").trim() || "Actualité locale",
      speaker: String(body?.speaker ?? "").trim() || "Rédaction ZEINI CANAL INFO",
      duration: String(body?.duration ?? "").trim(),
      publishedAt: String(body?.publishedAt ?? "").trim() || "À l'instant",
      audioUrl,
      coverImage: String(body?.coverImage ?? "").trim(),
      description: String(body?.description ?? "").trim(),
      isRadioLive,
      sortOrder: Number.isFinite(parsedOrder) ? parsedOrder : isRadioLive ? 0 : 1,
    })
    .returning();

  return NextResponse.json({ ok: true, audio: row ?? null });
}
