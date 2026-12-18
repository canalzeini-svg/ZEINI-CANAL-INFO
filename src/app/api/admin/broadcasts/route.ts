import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { broadcasts } from "@/db/schema";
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
  const rows = await db.select().from(broadcasts).orderBy(asc(broadcasts.sortOrder));
  return NextResponse.json({ ok: true, broadcasts: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = String(body?.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: "Le titre est requis." }, { status: 400 });
  }
  const [row] = await db
    .insert(broadcasts)
    .values({
      id: `v-${Date.now().toString(36)}`,
      title,
      showName: String(body?.showName ?? "ZEINI CANAL INFO").trim(),
      duration: String(body?.duration ?? "EN DIRECT").trim(),
      publishedAt: String(body?.publishedAt ?? "À l'instant").trim(),
      isLive: Boolean(body?.isLive),
      viewers: String(body?.viewers ?? "1080p HD").trim(),
      presenter: String(body?.presenter ?? "Rédaction ZEINI CANAL INFO").trim(),
      rubric: String(body?.rubric ?? "Sahara & Sahel").trim(),
      thumbnail: String(body?.thumbnail ?? "").trim(),
      summary: String(body?.summary ?? "").trim(),
      keyPoints: Array.isArray(body?.keyPoints) ? (body.keyPoints as string[]) : [],
      sortOrder: Number(body?.sortOrder ?? 99) || 99,
    })
    .returning();
  return NextResponse.json({ ok: true, broadcast: row ?? null });
}
