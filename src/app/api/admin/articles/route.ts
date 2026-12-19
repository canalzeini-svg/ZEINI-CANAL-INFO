import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { articles } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import {
  computeReadTime,
  isArticleImageTooLarge,
  isValidArticleImage,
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

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const rows = await db
    .select()
    .from(articles)
    .orderBy(desc(articles.featured), asc(articles.publishedOrder), desc(articles.createdAt));
  return NextResponse.json({ ok: true, articles: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  const title = String(body?.title ?? "").trim();
  if (!title) {
    return NextResponse.json(
      { ok: false, error: "Le titre de l'article / de l'information est requis." },
      { status: 400 },
    );
  }

  const subtitle = String(body?.subtitle ?? "").trim();
  if (!subtitle) {
    return NextResponse.json(
      { ok: false, error: "Le chapeau de l'article (résumé d'accroche) est requis." },
      { status: 400 },
    );
  }

  const image = String(body?.image ?? "").trim();
  if (!image) {
    return NextResponse.json(
      { ok: false, error: "La photo de l'article est requise (importez une image ou collez un lien)." },
      { status: 400 },
    );
  }
  if (!isValidArticleImage(image)) {
    return NextResponse.json(
      {
        ok: false,
        error: isArticleImageTooLarge(image)
          ? "La photo dépasse la taille maximale autorisée (1,5 Mo). Choisissez une image plus légère."
          : "Format de photo invalide (utilisez une photo JPG/PNG/WEBP ou un lien https://).",
      },
      { status: 400 },
    );
  }

  const content = normalizeParagraphs(body?.content);
  if (content.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Les détails de l'article sont requis (rédigez au moins un paragraphe)." },
      { status: 400 },
    );
  }

  const featured = Boolean(body?.featured);
  const rawOrder = body?.publishedOrder;
  const parsedOrder =
    rawOrder !== undefined && rawOrder !== null && String(rawOrder).trim() !== ""
      ? Number(rawOrder)
      : NaN;
  const publishedOrder = Number.isFinite(parsedOrder) ? parsedOrder : featured ? 0 : 1;

  const readTimeInput = String(body?.readTime ?? "").trim();
  const readTime = readTimeInput || computeReadTime(subtitle, content);
  const tags = normalizeTags(body?.tags);
  const typeId =
    body?.typeId === null || body?.typeId === undefined || body?.typeId === ""
      ? null
      : Number.isFinite(Number(body.typeId))
        ? Number(body.typeId)
        : null;

  const id = `art-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const [row] = await db
    .insert(articles)
    .values({
      id,
      title,
      subtitle,
      rubric: String(body?.rubric ?? "").trim() || "Sahara & Sahel",
      author: String(body?.author ?? "").trim() || "Rédaction ZEINI CANAL INFO",
      location: String(body?.location ?? "").trim() || "Algérie",
      publishedAt: String(body?.publishedAt ?? "").trim() || "À l'instant",
      publishedOrder,
      readTime,
      featured,
      image,
      imageCaption: String(body?.imageCaption ?? "").trim(),
      content,
      tags,
      typeId,
    })
    .returning();
  return NextResponse.json({ ok: true, article: row ?? null });
}
