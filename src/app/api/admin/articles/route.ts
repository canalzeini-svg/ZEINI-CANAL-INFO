import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { articles } from "@/db/schema";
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
  const rows = await db.select().from(articles).orderBy(asc(articles.publishedOrder));
  return NextResponse.json({ ok: true, articles: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = String(body?.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: "Le titre est requis." }, { status: 400 });
  }
  const id = `art-${Date.now().toString(36)}`;
  const [row] = await db
    .insert(articles)
    .values({
      id,
      title,
      subtitle: String(body?.subtitle ?? "").trim(),
      rubric: String(body?.rubric ?? "Sahara & Sahel").trim(),
      author: String(body?.author ?? "Rédaction ZEINI CANAL INFO").trim(),
      location: String(body?.location ?? "").trim(),
      publishedAt: String(body?.publishedAt ?? "À l'instant").trim(),
      publishedOrder: Number(body?.publishedOrder ?? 99) || 99,
      readTime: String(body?.readTime ?? "3 min de lecture").trim(),
      featured: Boolean(body?.featured),
      image: String(body?.image ?? "").trim(),
      imageCaption: String(body?.imageCaption ?? "").trim(),
      content: Array.isArray(body?.content) ? (body.content as string[]) : [],
      tags: Array.isArray(body?.tags) ? (body.tags as string[]) : [],
      typeId: typeof body?.typeId === "number" ? body.typeId : null,
    })
    .returning();
  return NextResponse.json({ ok: true, article: row ?? null });
}
