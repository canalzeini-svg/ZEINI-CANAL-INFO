import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { articles, bookmarks } from "@/db/schema";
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

const TEXT_FIELDS = [
  "title",
  "subtitle",
  "rubric",
  "author",
  "location",
  "publishedAt",
  "readTime",
  "image",
  "imageCaption",
] as const;

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const patch: Record<string, unknown> = {};
  for (const field of TEXT_FIELDS) {
    if (typeof body?.[field] === "string") patch[field] = String(body[field]).trim();
  }
  if (typeof body?.publishedOrder === "number") patch.publishedOrder = body.publishedOrder;
  if (typeof body?.featured === "boolean") patch.featured = body.featured;
  if (Array.isArray(body?.content)) patch.content = body.content;
  if (Array.isArray(body?.tags)) patch.tags = body.tags;
  if (body?.typeId === null || typeof body?.typeId === "number") patch.typeId = body.typeId;
  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }
  const [row] = await db.update(articles).set(patch).where(eq(articles.id, id)).returning();
  return NextResponse.json({ ok: true, article: row ?? null });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await db.delete(bookmarks).where(eq(bookmarks.articleId, id));
  await db.delete(articles).where(eq(articles.id, id));
  return NextResponse.json({ ok: true });
}
