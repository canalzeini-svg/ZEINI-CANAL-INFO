import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

function readDeviceKey(value: string | null) {
  if (!value) return "";
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

export async function GET(request: Request) {
  await ensureSeeded();
  const deviceKey = readDeviceKey(new URL(request.url).searchParams.get("deviceKey"));
  if (!deviceKey) {
    return NextResponse.json({ ok: true, articleIds: [] });
  }
  const rows = await db
    .select({ articleId: bookmarks.articleId })
    .from(bookmarks)
    .where(eq(bookmarks.deviceKey, deviceKey));
  return NextResponse.json({ ok: true, articleIds: rows.map((row) => row.articleId) });
}

export async function POST(request: Request) {
  await ensureSeeded();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }

  const payload = (body ?? {}) as { deviceKey?: string; articleId?: string; saved?: boolean };
  const deviceKey = readDeviceKey(payload.deviceKey ?? null);
  const articleId = String(payload.articleId ?? "").slice(0, 40);

  if (!deviceKey || !articleId) {
    return NextResponse.json({ ok: false, error: "Paramètres manquants." }, { status: 400 });
  }

  if (payload.saved) {
    await db
      .insert(bookmarks)
      .values({ deviceKey, articleId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.deviceKey, deviceKey), eq(bookmarks.articleId, articleId)));
  }

  const rows = await db
    .select({ articleId: bookmarks.articleId })
    .from(bookmarks)
    .where(eq(bookmarks.deviceKey, deviceKey));

  return NextResponse.json({ ok: true, articleIds: rows.map((row) => row.articleId) });
}
