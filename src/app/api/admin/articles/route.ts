import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articles } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import {
  computeReadTime,
  isArticleImageTooLarge,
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

export async function GET(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }
  try {
    await ensureSeeded();
    const onlyArchived = new URL(request.url).searchParams.get("archived") === "1";
    const rows = await db
      .select()
      .from(articles)
      .where(eq(articles.archived, onlyArchived))
      .orderBy(desc(articles.featured), asc(articles.publishedOrder), desc(articles.createdAt));
    return NextResponse.json({ ok: true, articles: rows, dbConnected: true });
  } catch (error) {
    const { ARTICLES } = await import("@/lib/seed-data");
    return NextResponse.json({
      ok: true,
      articles: ARTICLES.map((a) => ({ ...a, typeId: null, views: 0 })),
      dbConnected: false,
      dbError: describeError(error),
    });
  }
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
      {
        ok: false,
        error: "La photo de l'article est obligatoire avant de publier une information.",
      },
      { status: 400 },
    );
  }
  if (!isValidArticleImage(image)) {
    return NextResponse.json(
      {
        ok: false,
        error: isArticleImageTooLarge(image)
          ? "La photo en ligne dépasse la limite : importez-la via le bouton de téléversement."
          : "Format de photo invalide (importez n'importe quel fichier image ou collez un lien https://).",
      },
      { status: 400 },
    );
  }

  const content = normalizeParagraphs(body?.content);
  if (content.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "L'article écrit (détails de l'information) est obligatoire avant publication.",
      },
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
      rubric: String(body?.rubric ?? "").trim() || "Actualité locale",
      author: String(body?.author ?? "").trim() || "Rédaction ZEINI CANAL INFO",
      location: String(body?.location ?? "").trim() || "Algérie",
      publishedAt: String(body?.publishedAt ?? "").trim() || "À l'instant",
      publishedOrder,
      readTime,
      featured,
      image,
      imageCaption: String(body?.imageCaption ?? "").trim(),
      imageFit: normalizeImageFit(body?.imageFit),
      videoUrl: String(body?.videoUrl ?? "").trim(),
      videoTitle: String(body?.videoTitle ?? "").trim(),
      audioUrl: String(body?.audioUrl ?? "").trim(),
      audioTitle: String(body?.audioTitle ?? "").trim(),
      status: normalizeArticleStatus(body?.status),
      content,
      tags,
      typeId,
    })
    .returning();
  return NextResponse.json({ ok: true, article: row ?? null });
}
