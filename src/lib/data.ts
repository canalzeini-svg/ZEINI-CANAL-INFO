import { asc, count, desc, eq, sql } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { d1Raw, db } from "@/db";
import { ensureMigratedColumns, SCHEMA_STATEMENTS } from "@/db/ddl";
import {
  admins,
  articles,
  articleTypes,
  audios,
  bookmarks,
  broadcasts,
  comments,
  correspondences,
  images,
  likes,
  mediaChunks,
  mediaFiles,
  pushNotifications,
  radioState,
  scheduleItems,
  siteSettings,
  subscribers,
  tickerItems,
  tips,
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
import type { ArticleRow, RadioConfig, SiteData, SocialLinks } from "@/lib/site-types";

/** Source des données affichées : la base D1, ou le contenu intégré en secours. */
export type DataSource = "d1" | "seed";

export type SiteDataPayload = SiteData & { source: DataSource };

let seedPromise: Promise<void> | null = null;
let schemaPromise: Promise<void> | null = null;

/**
 * Crée les tables D1 et migre les nouvelles colonnes si elles n'existent pas encore.
 */
export async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const statement of SCHEMA_STATEMENTS) {
        await d1Raw(statement);
      }
      await ensureMigratedColumns((statement) => d1Raw(statement));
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

async function isDemoReset(): Promise<boolean> {
  const rows = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, "demo_reset"))
    .limit(1);
  return rows[0]?.value === "1";
}

async function runSeed() {
  await ensureSchema();

  // Toujours garantir le compte propriétaire et les catégories de classement des médias
  if ((await countTable(admins)) === 0) {
    await db.insert(admins).values(OWNER_ADMIN).onConflictDoNothing();
  }

  if ((await countTable(articleTypes)) === 0) {
    for (const typeItem of ARTICLE_TYPES) {
      await db.insert(articleTypes).values(typeItem).onConflictDoNothing();
    }
  }

  if ((await countTable(radioState)) === 0) {
    await db.insert(radioState).values({ isOnAir: true, listeners: 4820 });
  }

  // Si le propriétaire a cliqué sur "Réinitialiser les tests", ne jamais réinsérer les exemples !
  if (await isDemoReset()) {
    return;
  }

  const typeRows = await db.select().from(articleTypes);
  const slugToId = new Map(typeRows.map((row) => [row.slug, row.id]));

  // Insérer ligne par ligne pour respecter la limite stricte de 100 paramètres liés par requête sur Cloudflare D1
  if ((await countTable(articles)) === 0) {
    for (const article of ARTICLES) {
      await db
        .insert(articles)
        .values({
          ...article,
          typeId: slugToId.get(ARTICLE_TYPE_BY_ID[article.id] ?? "") ?? null,
        })
        .onConflictDoNothing();
    }
  }

  if ((await countTable(broadcasts)) === 0) {
    for (const broadcast of BROADCASTS) {
      await db.insert(broadcasts).values(broadcast).onConflictDoNothing();
    }
  }
  if ((await countTable(tickerItems)) === 0) {
    for (const item of TICKER) {
      await db.insert(tickerItems).values(item);
    }
  }
  if ((await countTable(scheduleItems)) === 0) {
    for (const item of SCHEDULE) {
      await db.insert(scheduleItems).values(item);
    }
  }
}

/** Initialise les données de démonstration une seule fois (sauf si réinitialisées par le propriétaire). */
export async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = runSeed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

/**
 * Réinitialise tous les contenus de test afin que le propriétaire démarre ses vraies publications.
 * Conserve les comptes administrateurs (`admins`) et le classement des types de médias (`article_types`).
 */
export async function resetDemoData(options: { clearSubscribers?: boolean } = {}) {
  await ensureSchema();

  // Enregistrer le drapeau permanent pour empêcher le retour des données de démonstration
  await d1Raw(
    "INSERT INTO `site_settings` (`key`, `value`, `updated_at`) VALUES ('demo_reset', '1', unixepoch()) ON CONFLICT(`key`) DO UPDATE SET `value` = '1', `updated_at` = unixepoch()",
  );

  await db.delete(bookmarks);
  await db.delete(articles);
  await db.delete(broadcasts);
  await db.delete(audios);
  await db.delete(tickerItems);
  await db.delete(scheduleItems);
  await db.delete(tips);
  await db.delete(correspondences);
  await db.delete(comments);
  await db.delete(likes);
  await db.delete(pushNotifications);
  await db.delete(images);
  await db.delete(mediaChunks);
  await db.delete(mediaFiles);

  if (options.clearSubscribers) {
    await db.delete(subscribers);
  }

  // S'assurer que les types de classement restent disponibles pour les vraies publications
  if ((await countTable(articleTypes)) === 0) {
    for (const typeItem of ARTICLE_TYPES) {
      await db.insert(articleTypes).values(typeItem).onConflictDoNothing();
    }
  }

  seedPromise = null;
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
    audios: [],
    ticker: TICKER.map((item, index) => ({ id: index + 1, ...item })),
    schedule: SCHEDULE.map((item, index) => ({ id: index + 1, ...item })),
    types,
    listeners: 4820,
    onAir: true,
    subscriberCount: 0,
    demoReset: false,
    source: "seed",
  };
}

export function describeError(error: unknown) {
  return error instanceof Error ? error.message : "erreur inconnue";
}

export async function getSiteData(): Promise<SiteDataPayload> {
  try {
    await ensureSeeded();
    const [
      allArticleRows,
      broadcastRows,
      audioRows,
      tickerRows,
      scheduleRows,
      typeRows,
      radioRows,
      subscriberCount,
      settingsRows,
    ] = await Promise.all([
      db
        .select()
        .from(articles)
        .where(eq(articles.archived, false))
        .orderBy(desc(articles.featured), asc(articles.publishedOrder), desc(articles.createdAt)),
      db.select().from(broadcasts).orderBy(asc(broadcasts.sortOrder)),
      db
        .select()
        .from(audios)
        .orderBy(desc(audios.isRadioLive), asc(audios.sortOrder), desc(audios.createdAt)),
      db.select().from(tickerItems).orderBy(asc(tickerItems.sortOrder)),
      db.select().from(scheduleItems).orderBy(asc(scheduleItems.sortOrder)),
      db.select().from(articleTypes).orderBy(asc(articleTypes.sortOrder)),
      db.select().from(radioState).limit(1),
      countSubscribers(),
      db.select().from(siteSettings),
    ]);

    const settingsMap = new Map(settingsRows.map((s) => [s.key, s.value]));
    const demoWasReset = settingsMap.get("demo_reset") === "1";
    let socialLinks: SocialLinks = {};
    let radioConfig: RadioConfig = {};
    try {
      const rawSocial = settingsMap.get("social_links");
      if (rawSocial) socialLinks = JSON.parse(rawSocial) as SocialLinks;
    } catch {
      /* ignore */
    }
    try {
      const rawRadio = settingsMap.get("radio_config");
      if (rawRadio) radioConfig = JSON.parse(rawRadio) as RadioConfig;
    } catch {
      /* ignore */
    }

    const publishedArticles = allArticleRows.filter(
      (a) => !a.status || a.status === "published",
    );

    const radio = radioRows[0];
    return {
      articles: publishedArticles,
      broadcasts: broadcastRows,
      audios: audioRows,
      ticker: tickerRows,
      schedule: scheduleRows,
      types: typeRows,
      listeners: radio?.listeners ?? 4820,
      onAir: radio?.isOnAir ?? true,
      subscriberCount,
      demoReset: demoWasReset,
      socialLinks,
      radioConfig,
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
    const row = rows[0] as ArticleRow | undefined;
    if (!row || row.status === "pending") return null;
    return row;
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
