import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  articles,
  articleTypes,
  audios,
  broadcasts,
  siteSettings,
  subscribers,
  tickerItems,
  tips,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

async function countOf(
  table: Parameters<typeof db.select>[0] extends never
    ? never
    : Parameters<ReturnType<typeof db.select>["from"]>[0],
) {
  const rows = await db.select({ value: count() }).from(table);
  return Number(rows[0]?.value ?? 0);
}

export async function GET() {
  try {
    await requireAdmin();
    await ensureSeeded();
    const [
      articleCount,
      typeCount,
      broadcastCount,
      audioCount,
      tickerCount,
      tipCount,
      subscriberCount,
      resetRow,
    ] = await Promise.all([
      countOf(articles),
      countOf(articleTypes),
      countOf(broadcasts),
      countOf(audios),
      countOf(tickerItems),
      countOf(tips),
      countOf(subscribers),
      db.select().from(siteSettings).where(eq(siteSettings.key, "demo_reset")).limit(1),
    ]);
    return NextResponse.json({
      ok: true,
      demoReset: resetRow[0]?.value === "1",
      stats: {
        articles: articleCount,
        types: typeCount,
        broadcasts: broadcastCount,
        audios: audioCount,
        ticker: tickerCount,
        tips: tipCount,
        subscribers: subscriberCount,
      },
    });
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      { ok: false, error: message === "unauthorized" ? "Non autorisé." : message },
      { status: message === "unauthorized" ? 401 : 503 },
    );
  }
}
