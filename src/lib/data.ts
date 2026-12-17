import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  articles,
  bookmarks,
  broadcasts,
  radioState,
  scheduleItems,
  subscribers,
  tickerItems,
} from "@/db/schema";
import { ARTICLES, BROADCASTS, SCHEDULE, TICKER } from "@/lib/seed-data";

export type SiteData = {
  articles: (typeof articles.$inferSelect)[];
  broadcasts: (typeof broadcasts.$inferSelect)[];
  ticker: (typeof tickerItems.$inferSelect)[];
  schedule: (typeof scheduleItems.$inferSelect)[];
  listeners: number;
  onAir: boolean;
  subscriberCount: number;
};

let seedPromise: Promise<void> | null = null;

async function runSeed() {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(articles);

  if (count === 0) {
    await db.insert(articles).values(ARTICLES).onConflictDoNothing();
  }

  const broadcastRows = await db.select({ id: broadcasts.id }).from(broadcasts);
  if (broadcastRows.length === 0) {
    await db.insert(broadcasts).values(BROADCASTS).onConflictDoNothing();
  }

  const tickerRows = await db.select({ id: tickerItems.id }).from(tickerItems);
  if (tickerRows.length === 0) {
    await db.insert(tickerItems).values(TICKER);
  }

  const scheduleRows = await db.select({ id: scheduleItems.id }).from(scheduleItems);
  if (scheduleRows.length === 0) {
    await db.insert(scheduleItems).values(SCHEDULE);
  }

  const radioRows = await db.select({ id: radioState.id }).from(radioState);
  if (radioRows.length === 0) {
    await db.insert(radioState).values({ isOnAir: true, listeners: 4820 });
  }
}

export async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = runSeed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

export async function getSiteData(): Promise<SiteData> {
  await ensureSeeded();

  const [articleRows, broadcastRows, tickerRows, scheduleRows, radioRows, subscriberRows] =
    await Promise.all([
      db.select().from(articles).orderBy(asc(articles.publishedOrder)),
      db.select().from(broadcasts).orderBy(asc(broadcasts.sortOrder)),
      db.select().from(tickerItems).orderBy(asc(tickerItems.sortOrder)),
      db.select().from(scheduleItems).orderBy(asc(scheduleItems.sortOrder)),
      db.select().from(radioState).limit(1),
      db.select({ count: sql<number>`count(*)::int` }).from(subscribers),
    ]);

  const radio = radioRows[0];

  return {
    articles: articleRows,
    broadcasts: broadcastRows,
    ticker: tickerRows,
    schedule: scheduleRows,
    listeners: radio?.listeners ?? 4820,
    onAir: radio?.isOnAir ?? true,
    subscriberCount: subscriberRows[0]?.count ?? 0,
  };
}

export async function getArticle(id: string) {
  await ensureSeeded();
  const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function registerView(id: string) {
  const rows = await db
    .update(articles)
    .set({ views: sql`${articles.views} + 1` })
    .where(eq(articles.id, id))
    .returning({ views: articles.views });
  return rows[0]?.views ?? 0;
}

export async function getBookmarks(deviceKey: string) {
  if (!deviceKey) return [];
  const rows = await db
    .select({ articleId: bookmarks.articleId })
    .from(bookmarks)
    .where(eq(bookmarks.deviceKey, deviceKey));
  return rows.map((row) => row.articleId);
}

export async function getRadioSnapshot() {
  await ensureSeeded();
  const rows = await db.select().from(radioState).limit(1);
  const row = rows[0];
  return {
    onAir: row?.isOnAir ?? true,
    listeners: row?.listeners ?? 4820,
  };
}
