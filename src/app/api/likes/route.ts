import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { likes } from "@/db/schema";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

function readDeviceKey(value: string | null) {
  if (!value) return "";
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const articleId = (url.searchParams.get("articleId") ?? "").slice(0, 60);
  const deviceKey = readDeviceKey(url.searchParams.get("deviceKey"));
  if (!articleId) {
    return NextResponse.json({ ok: true, total: 0, liked: false });
  }
  try {
    await ensureSeeded();
    const totalRows = await db.select({ value: count() }).from(likes).where(eq(likes.articleId, articleId));
    let liked = false;
    if (deviceKey) {
      const rows = await db
        .select({ value: count() })
        .from(likes)
        .where(and(eq(likes.articleId, articleId), eq(likes.deviceKey, deviceKey)));
      liked = Number(rows[0]?.value ?? 0) > 0;
    }
    return NextResponse.json({ ok: true, total: Number(totalRows[0]?.value ?? 0), liked });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: describeError(error) },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    articleId?: string;
    deviceKey?: string;
    saved?: boolean;
  } | null;
  const articleId = String(body?.articleId ?? "").slice(0, 60);
  const deviceKey = readDeviceKey(body?.deviceKey ?? null);
  if (!articleId || !deviceKey) {
    return NextResponse.json({ ok: false, error: "Paramètres manquants." }, { status: 400 });
  }
  try {
    await ensureSeeded();
    if (body?.saved) {
      await db.insert(likes).values({ articleId, deviceKey }).onConflictDoNothing();
    } else {
      await db
        .delete(likes)
        .where(and(eq(likes.articleId, articleId), eq(likes.deviceKey, deviceKey)));
    }
    const totalRows = await db.select({ value: count() }).from(likes).where(eq(likes.articleId, articleId));
    return NextResponse.json({
      ok: true,
      total: Number(totalRows[0]?.value ?? 0),
      liked: Boolean(body?.saved),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: describeError(error) },
      { status: 503 },
    );
  }
}
