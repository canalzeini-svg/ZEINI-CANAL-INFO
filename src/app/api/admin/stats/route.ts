import { NextResponse } from "next/server";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  admins,
  articles,
  articleTypes,
  audios,
  broadcasts,
  comments,
  correspondences,
  images,
  pushNotifications,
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
      allArticles,
      typeCount,
      broadcastCount,
      audioCount,
      imageCount,
      tickerCount,
      allTips,
      allCorrespondences,
      allComments,
      notifCount,
      adminCount,
      subscriberCount,
      resetRow,
    ] = await Promise.all([
      db.select().from(articles).orderBy(desc(articles.views)),
      countOf(articleTypes),
      countOf(broadcasts),
      countOf(audios),
      countOf(images),
      countOf(tickerItems),
      db.select({ status: tips.status }).from(tips),
      db.select({ status: correspondences.status }).from(correspondences),
      db.select({ status: comments.status }).from(comments),
      countOf(pushNotifications),
      countOf(admins),
      countOf(subscribers),
      db.select().from(siteSettings).where(eq(siteSettings.key, "demo_reset")).limit(1),
    ]);

    const publishedCount = allArticles.filter((a) => !a.status || a.status === "published").length;
    const pendingArticlesCount = allArticles.filter((a) => a.status === "pending").length;
    const archivedArticlesCount = allArticles.filter((a) => a.status === "archived").length;
    const totalViews = allArticles.reduce((acc, a) => acc + Number(a.views ?? 0), 0);
    const propositionsPending = allTips.filter((t) => t.status === "nouveau").length;
    const correspondencesPending = allCorrespondences.filter((c) => c.status === "non_lu").length;
    const commentsPending = allComments.filter((c) => c.status === "pending").length;

    const topArticles = allArticles.slice(0, 5).map((a) => ({
      id: a.id,
      title: a.title,
      rubric: a.rubric,
      views: a.views,
      status: a.status || "published",
    }));

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      demoReset: resetRow[0]?.value === "1",
      topArticles,
      stats: {
        articles: publishedCount,
        articlesTotal: allArticles.length,
        articlesPending: pendingArticlesCount,
        articlesArchived: archivedArticlesCount,
        totalViews,
        images: imageCount,
        types: typeCount,
        broadcasts: broadcastCount,
        audios: audioCount,
        videoPodcast: broadcastCount + audioCount,
        ticker: tickerCount,
        tips: allTips.length,
        propositionsPending,
        correspondences: allCorrespondences.length,
        correspondencesPending,
        comments: allComments.length,
        commentsPending,
        notifications: notifCount,
        admins: adminCount,
        subscribers: subscriberCount,
      },
    });
  } catch (error) {
    return NextResponse.json({
      ok: true,
      dbConnected: false,
      dbError: describeError(error),
      demoReset: false,
      topArticles: [],
      stats: {
        articles: ARTICLES.length,
        articlesTotal: ARTICLES.length,
        articlesPending: 0,
        articlesArchived: 0,
        totalViews: 0,
        images: 0,
        types: ARTICLE_TYPES.length,
        broadcasts: BROADCASTS.length,
        audios: 0,
        videoPodcast: BROADCASTS.length,
        ticker: TICKER.length,
        tips: 0,
        propositionsPending: 0,
        correspondences: 0,
        correspondencesPending: 0,
        comments: 0,
        commentsPending: 0,
        notifications: 0,
        admins: 1,
        subscribers: 0,
      },
    });
  }
}
