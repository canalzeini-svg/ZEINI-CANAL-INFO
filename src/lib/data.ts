import { asc, count, desc, eq, sql } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { d1Raw, db } from "@/db";
import { ensureArticleTypeColumn, SCHEMA_STATEMENTS } from "@/db/ddl";
import {
  admins,
  articles,
  articleTypes,
  bookmarks,
  broadcasts,
  radioState,
  scheduleItems,
  subscribers,
  tickerItems,
} from "@/db/schema";
import {
  ARTICLES,
  ARTICLE_TYPES,
  ARTICLE_TYPE_BY_ID,
  BROADCASTS,
  OWNER_ADMIN,
  SCHEDULE,
  TICKER,
} from "@/lib/seed-data";
import type { ArticleRow, SiteData } from "@/lib/site-types";

/** Source des données affichées : la base D1, ou le contenu intégré en secours. */
export type DataSource = "d1" | "seed";

export type SiteDataPayload = SiteData & { source: DataSource };

let seedPromise: Promise<void> | null = null;
let schemaPromise: Promise<void> | null = null;

/**
 * Crée les tables D1 si elles n'existent pas encore.
 * Exécuté une seule fois par processus, avant le seed.
 */
async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const statement of SCHEMA_STATEMENTS) {
        await d1Raw(statement);
      }
      await ensureArticleTypeColumn((statement) => d1Raw(statement));
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

async function countTable(table: SQLiteTable) {
  const rows = await db.select({ value: count() }).from(table);
  return Number(rows[0]?.value ?? 0);
}

async function runSeed() {
  await ensureSchema();

  if ((await countTable(admins)) === 0) {
    await db.insert(admins).values(OWNER_ADMIN).onConflictDoNothing();
  }

  if ((await countTable(articleTypes)) === 0) {
    await db.insert(articleTypes).values(ARTICLE_TYPES).onConflictDoNothing();
  }

  const typeRows = await db.select().from(articleTypes);
  const slugToId = new Map(typeRows.map((row) => [row.slug, row.id]));

  if ((await countTable(articles)) === 0) {
    const values = ARTICLES.map((article) => {
      const { ...rest } = article;
      return {
        ...rest,
        typeId: slugToId.get(ARTICLE_TYPE_BY_ID[article.id] ?? "") ?? null,
      };
    });
    await db.insert(articles).values(values).onConflictDoNothing();
  }

  if ((await countTable(broadcasts)) === 0) {
    await db.insert(broadcasts).values(BROADCASTS).onConflictDoNothing();
  }
  if ((await countTable(tickerItems)) === 0) {
    await db.insert(tickerItems).values(TICKER);
  }
  if ((await countTable(scheduleItems)) === 0) {
    await db.insert(scheduleItems).values(SCHEDULE);
  }
  if ((await countTable(radioState)) === 0) {
    await db.insert(radioState).values({ isOnAir: true, listeners: 4820 });
  }
}

/** Initialise les données de démonstration une seule fois (idempotent). */
export async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = runSeed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

export async function countSubscribers() {
  return countTable(subscribers);
}

/** Contenu intégré utilisé quand D1 est indisponible. */
function seedSiteData(): SiteDataPayload {
  const types = ARTICLE_TYPES.map((type, index) => ({ id: index + 1, ...type }));
  const slugToId = new Map(types.map((type) => [type.slug, type.id]));
  return {
    articles: ARTICLES.map((article) => ({
      ...article,
      typeId: slugToId.get(ARTICLE_TYPE_BY_ID[article.id] ?? "") ?? null,
      views: 0,
    })) as ArticleRow[],
    broadcasts: BROADCASTS,
    ticker: TICKER.map((item, index) => ({ id: index + 1, ...item })),
    schedule: SCHEDULE.map((item, index) => ({ id: index + 1, ...item })),
    types,
    listeners: 4820,
    onAir: true,
    subscriberCount: 0,
    source: "seed",
  };
}

export function describeError(error: unknown) {
  return error instanceof Error ? error.message : "erreur inconnue";
}

export async function getSiteData(): Promise<SiteDataPayload> {
  try {
    await ensureSeeded();
    const [articleRows, broadcastRows, tickerRows, scheduleRows, typeRows, radioRows, subscriberCount] =
      await Promise.all([
        db
          .select()
          .from(articles)
          .orderBy(desc(articles.featured), asc(articles.publishedOrder), desc(articles.createdAt)),
        db.select().from(broadcasts).orderBy(asc(broadcasts.sortOrder)),
        db.select().from(tickerItems).orderBy(asc(tickerItems.sortOrder)),
        db.select().from(scheduleItems).orderBy(asc(scheduleItems.sortOrder)),
        db.select().from(articleTypes).orderBy(asc(articleTypes.sortOrder)),
        db.select().from(radioState).limit(1),
        countSubscribers(),
      ]);

    const radio = radioRows[0];
    return {
      articles: articleRows,
      broadcasts: broadcastRows,
      ticker: tickerRows,
      schedule: scheduleRows,
      types: typeRows,
      listeners: radio?.listeners ?? 4820,
      onAir: radio?.isOnAir ?? true,
      subscriberCount,
      source: "d1",
    };
  } catch (error) {
    console.error("[zeini] D1 indisponible, contenu intégré utilisé :", describeError(error));
    return seedSiteData();
  }
}

export async function getArticle(id: string): Promise<ArticleRow | null> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
    return (rows[0] as ArticleRow | undefined) ?? null;
  } catch (error) {
    console.error("[zeini] lecture article en secours :", describeError(error));
    const found = ARTICLES.find((article) => article.id === id);
    if (!found) return null;
    const types = ARTICLE_TYPES.map((type, index) => ({ id: index + 1, ...type }));
    const slugToId = new Map(types.map((type) => [type.slug, type.id]));
    return {
      ...found,
      typeId: slugToId.get(ARTICLE_TYPE_BY_ID[id] ?? "") ?? null,
      views: 0,
    } as ArticleRow;
  }
}

export async function registerView(id: string) {
  try {
    const rows = await db
      .update(articles)
      .set({ views: sql`${articles.views} + 1` })
      .where(eq(articles.id, id))
      .returning({ views: articles.views });
    return rows[0]?.views ?? 0;
  } catch {
    return 0;
  }
}

export async function getRadioSnapshot() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(radioState).limit(1);
    const row = rows[0];
    return {
      onAir: row?.isOnAir ?? true,
      listeners: row?.listeners ?? 4820,
    };
  } catch {
    return { onAir: true, listeners: 4820 };
  }
}

export async function listBookmarks(deviceKey: string) {
  const rows = await db
    .select({ articleId: bookmarks.articleId })
    .from(bookmarks)
    .where(eq(bookmarks.deviceKey, deviceKey));
  return rows.map((row) => row.articleId);
}
