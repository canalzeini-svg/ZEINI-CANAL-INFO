import { NextResponse } from "next/server";
import { sql, eq } from "drizzle-orm";
import { db } from "@/db";
import { articles } from "@/db/schema";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    await ensureSeeded();
    const rows = await db.select({ views: articles.views }).from(articles).where(eq(articles.id, id)).limit(1);
    return NextResponse.json({ ok: true, views: rows[0]?.views ?? 0 });
  } catch (error) {
    return NextResponse.json({ ok: false, error: describeError(error), views: 0 }, { status: 503 });
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    await ensureSeeded();
    const rows = await db
      .update(articles)
      .set({ views: sql`${articles.views} + 1` })
      .where(eq(articles.id, id))
      .returning({ views: articles.views });
    return NextResponse.json({ ok: true, views: rows[0]?.views ?? 0 });
  } catch (error) {
    return NextResponse.json({ ok: false, error: describeError(error), views: 0 }, { status: 503 });
  }
}
