import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { ensureSchema } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const articleId = new URL(request.url).searchParams.get("articleId")?.trim() ?? "";
  if (!articleId) {
    return NextResponse.json({ ok: true, comments: [] });
  }
  try {
    await ensureSchema();
    const rows = await db
      .select()
      .from(comments)
      .where(and(eq(comments.articleId, articleId), eq(comments.status, "approved")))
      .orderBy(desc(comments.createdAt));
    return NextResponse.json({ ok: true, comments: rows });
  } catch {
    return NextResponse.json({ ok: true, comments: [] });
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    articleId?: string;
    authorName?: string;
    content?: string;
  } | null;

  const articleId = String(body?.articleId ?? "").trim().slice(0, 60);
  const authorName = String(body?.authorName ?? "").trim().slice(0, 80) || "Lecteur";
  const content = String(body?.content ?? "").trim().slice(0, 1500);

  if (!articleId || content.length < 3) {
    return NextResponse.json(
      { ok: false, error: "Veuillez écrire un commentaire (3 caractères minimum)." },
      { status: 400 },
    );
  }

  try {
    await ensureSchema();
    const [row] = await db
      .insert(comments)
      .values({
        articleId,
        authorName,
        content,
        status: "approved",
      })
      .returning();
    return NextResponse.json({ ok: true, comment: row ?? null });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Impossible d'enregistrer le commentaire pour le moment." },
      { status: 503 },
    );
  }
}
