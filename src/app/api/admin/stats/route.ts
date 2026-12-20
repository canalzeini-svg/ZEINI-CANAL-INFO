import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  articles,
  articleTypes,
  audios,
  broadcasts,
  images,
  siteSettings,
  subscribers,
  tickerItems,
  tips,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";
import { ARTICLES, ARTICLE_TYPES, BROADCASTS, TICKER } from "@/lib/seed-data";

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
  } catch {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }

  try {
    await ensureSeeded();
    const [
      articleCount,
      typeCount,
      broadcastCount,
      audioCount,
      imageCount,
      tickerCount,
      tipCount,
      subscriberCount,
      resetRow,
    ] = await Promise.all([
      countOf(articles),
      countOf(articleTypes),
      countOf(broadcasts),
      countOf(audios),
      countOf(images),
      countOf(tickerItems),
      countOf(tips),
      countOf(subscribers),
      db.select().from(siteSettings).where(eq(siteSettings.key, "demo_reset")).limit(1),
    ]);
    return NextResponse.json({
      ok: true,
      dbConnected: true,
      demoReset: resetRow[0]?.value === "1",
      stats: {
        articles: articleCount,
        images: imageCount,
        types: typeCount,
        broadcasts: broadcastCount,
        audios: audioCount,
        ticker: tickerCount,
        tips: tipCount,
        subscribers: subscriberCount,
      },
    });
  } catch (error) {
    return NextResponse.json({
      ok: true,
      dbConnected: false,
      dbError: describeError(error),
      demoReset: false,
      stats: {
        articles: ARTICLES.length,
        images: 0,
        types: ARTICLE_TYPES.length,
        broadcasts: BROADCASTS.length,
        audios: 0,
        ticker: TICKER.length,
        tips: 0,
        subscribers: 0,
      },
    });
  }
}
