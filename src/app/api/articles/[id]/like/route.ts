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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { deviceKey?: string } | null;
  const deviceKey = readDeviceKey(body?.deviceKey ?? null);
  if (!id || !deviceKey) {
    return NextResponse.json({ ok: false, error: "Paramètres manquants." }, { status: 400 });
  }
  try {
    await ensureSeeded();
    const rows = await db
      .select({ id: likes.id })
      .from(likes)
      .where(and(eq(likes.articleId, id), eq(likes.deviceKey, deviceKey)))
      .limit(1);
    if (rows[0]) {
      await db.delete(likes).where(eq(likes.id, rows[0].id));
    } else {
      await db.insert(likes).values({ articleId: id, deviceKey }).onConflictDoNothing();
    }
    const totalRows = await db.select({ value: count() }).from(likes).where(eq(likes.articleId, id));
    return NextResponse.json({
      ok: true,
      liked: !rows[0],
      total: Number(totalRows[0]?.value ?? 0),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: describeError(error) },
      { status: 503 },
    );
  }
}
