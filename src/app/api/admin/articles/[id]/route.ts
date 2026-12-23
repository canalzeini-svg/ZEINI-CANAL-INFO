import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { articles, bookmarks } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import {
  computeReadTime,
  isValidArticleImage,
  normalizeArticleStatus,
  normalizeImageFit,
  normalizeParagraphs,
  normalizeTags,
} from "@/lib/article-utils";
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
  "videoUrl",
  "videoTitle",
  "audioUrl",
  "audioTitle",
] as const;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!rows[0]) {
    return NextResponse.json({ ok: false, error: "Article introuvable." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, article: rows[0] });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const patch: Record<string, unknown> = {};

  for (const field of TEXT_FIELDS) {
    if (typeof body?.[field] === "string") {
      patch[field] = String(body[field]).trim();
    }
  }

  if (body?.imageFit !== undefined) {
    patch.imageFit = normalizeImageFit(body.imageFit);
  }
  if (body?.status !== undefined) {
    patch.status = normalizeArticleStatus(body.status);
  }

  if ("title" in patch && !patch.title) {
    return NextResponse.json({ ok: false, error: "Le titre de l'article est requis." }, { status: 400 });
  }
  if ("subtitle" in patch && !patch.subtitle) {
    return NextResponse.json({ ok: false, error: "Le chapeau de l'article est requis." }, { status: 400 });
  }
  if ("image" in patch) {
    const img = String(patch.image ?? "");
    if (!isValidArticleImage(img)) {
      return NextResponse.json(
        { ok: false, error: "La photo de l'article est obligatoire et doit être valide." },
        { status: 400 },
      );
    }
  }

  if (
    body?.publishedOrder !== undefined &&
    body?.publishedOrder !== null &&
    String(body.publishedOrder).trim() !== ""
  ) {
    const num = Number(body.publishedOrder);
    if (Number.isFinite(num)) patch.publishedOrder = num;
  }
  if (typeof body?.featured === "boolean") patch.featured = body.featured;
  if (typeof body?.archived === "boolean") patch.archived = body.archived;

  if (body?.content !== undefined) {
    const content = normalizeParagraphs(body.content);
    if (content.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Les détails écrits de l'article sont obligatoires." },
        { status: 400 },
      );
    }
    patch.content = content;
    if (!patch.readTime) {
      patch.readTime = computeReadTime(String(patch.subtitle ?? ""), content);
    }
  }

  if (body?.tags !== undefined) {
    patch.tags = normalizeTags(body.tags);
  }

  if (body?.typeId === null || body?.typeId === "") {
    patch.typeId = null;
  } else if (body?.typeId !== undefined && Number.isFinite(Number(body.typeId))) {
    patch.typeId = Number(body.typeId);
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: "Aucune modification." }, { status: 400 });
  }

  const [row] = await db.update(articles).set(patch).where(eq(articles.id, id)).returning();
  if (!row) {
    return NextResponse.json({ ok: false, error: "Article introuvable." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, article: row });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await db.delete(bookmarks).where(eq(bookmarks.articleId, id));
  await db.delete(articles).where(eq(articles.id, id));
  return NextResponse.json({ ok: true });
}
