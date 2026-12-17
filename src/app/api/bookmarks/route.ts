import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { describeError, ensureSeeded, listBookmarks } from "@/lib/data";

export const dynamic = "force-dynamic";

function readDeviceKey(value: string | null) {
  if (!value) return "";
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

function unavailable(error: unknown) {
  console.error("[zeini] bookmarks:", describeError(error));
  return NextResponse.json(
    { ok: false, error: "Service des favoris temporairement indisponible." },
    { status: 503 },
  );
}

export async function GET(request: Request) {
  const deviceKey = readDeviceKey(new URL(request.url).searchParams.get("deviceKey"));
  if (!deviceKey) {
    return NextResponse.json({ ok: true, articleIds: [] });
  }
  try {
    await ensureSeeded();
    return NextResponse.json({ ok: true, articleIds: await listBookmarks(deviceKey) });
  } catch (error) {
    return unavailable(error);
  }
}

export async function POST(request: Request) {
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

  try {
    await ensureSeeded();
    if (payload.saved) {
      await db.insert(bookmarks).values({ deviceKey, articleId }).onConflictDoNothing();
    } else {
      await db
        .delete(bookmarks)
        .where(and(eq(bookmarks.deviceKey, deviceKey), eq(bookmarks.articleId, articleId)));
    }
    return NextResponse.json({ ok: true, articleIds: await listBookmarks(deviceKey) });
  } catch (error) {
    return unavailable(error);
  }
}
