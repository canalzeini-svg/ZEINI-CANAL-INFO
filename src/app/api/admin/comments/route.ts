import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articles, comments } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSchema } from "@/lib/data";

export const dynamic = "force-dynamic";

async function guard() {
  try {
    await requireAdmin();
    await ensureSchema();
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
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }
  try {
    await ensureSchema();
    const [commentRows, articleRows] = await Promise.all([
      db.select().from(comments).orderBy(desc(comments.id)),
      db.select({ id: articles.id, title: articles.title }).from(articles),
    ]);
    const titleMap = new Map(articleRows.map((a) => [a.id, a.title]));
    return NextResponse.json({
      ok: true,
      comments: commentRows.map((c) => ({
        ...c,
        articleTitle: titleMap.get(c.articleId) ?? c.articleId,
      })),
    });
  } catch {
    return NextResponse.json({ ok: true, comments: [] });
  }
}

export async function PATCH(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { id?: number; status?: string } | null;
  const id = Number(body?.id);
  const status = String(body?.status ?? "").trim();
  if (!id || !["approved", "pending", "hidden"].includes(status)) {
    return NextResponse.json({ ok: false, error: "Paramètres invalides." }, { status: 400 });
  }
  await db.update(comments).set({ status }).where(eq(comments.id, id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { id?: number } | null;
  const id = Number(body?.id);
  if (!id) {
    return NextResponse.json({ ok: false, error: "Identifiant requis." }, { status: 400 });
  }
  await db.delete(comments).where(eq(comments.id, id));
  return NextResponse.json({ ok: true });
}
