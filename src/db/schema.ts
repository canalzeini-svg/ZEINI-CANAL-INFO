import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const nowDefault = sql`(unixepoch())`;

/** Paramètres globaux du site (ex: état d'initialisation et réinitialisation des tests). */
export const siteSettings = sqliteTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

/** Fichiers multimédias importés (images toutes dimensions, audios MP3/MP4/WAV…, vidéos MP4/WebM…). */
export const mediaFiles = sqliteTable("media_files", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(), // "image" | "audio" | "video"
  mimeType: text("mime_type").notNull(),
  fileName: text("file_name").notNull().default(""),
  byteSize: integer("byte_size").notNull().default(0),
  chunkCount: integer("chunk_count").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  durationSec: integer("duration_sec"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

export const mediaChunks = sqliteTable(
  "media_chunks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: text("media_id").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    dataB64: text("data_b64").notNull(),
  },
  (table) => [uniqueIndex("media_chunks_media_idx_unique").on(table.mediaId, table.chunkIndex)],
);

/** Catalogue dédié des images enregistrées dans la base de données Cloudflare D1 (tous formats et dimensions). */
export const images = sqliteTable("images", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default(""),
  caption: text("caption").notNull().default(""),
  fileName: text("file_name").notNull().default(""),
  mimeType: text("mime_type").notNull().default("image/jpeg"),
  url: text("url").notNull(),
  width: integer("width"),
  height: integer("height"),
  byteSize: integer("byte_size").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

/** Types d'informations / classement des médias (Actualité, Reportage, Dossier…). */
export const articleTypes = sqliteTable("article_types", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("📰"),
  color: text("color").notNull().default("#077EC0"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

export const articles = sqliteTable("articles", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  rubric: text("rubric").notNull(),
  author: text("author").notNull(),
  location: text("location").notNull(),
  publishedAt: text("published_at").notNull(),
  publishedOrder: integer("published_order").notNull().default(0),
  readTime: text("read_time").notNull(),
  featured: integer("featured", { mode: "boolean" }).notNull().default(false),
  image: text("image").notNull(),
  imageCaption: text("image_caption").notNull().default(""),
  imageFit: text("image_fit").notNull().default("cover"), // "cover" | "contain" | "natural"
  videoUrl: text("video_url").notNull().default(""),
  videoTitle: text("video_title").notNull().default(""),
  audioUrl: text("audio_url").notNull().default(""),
  audioTitle: text("audio_title").notNull().default(""),
  content: text("content", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  status: text("status").notNull().default("published"), // "published" | "pending" | "archived"
  typeId: integer("type_id"),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  views: integer("views").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

export const broadcasts = sqliteTable("broadcasts", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  showName: text("show_name").notNull(),
  duration: text("duration").notNull(),
  publishedAt: text("published_at").notNull(),
  isLive: integer("is_live", { mode: "boolean" }).notNull().default(false),
  viewers: text("viewers").notNull().default(""),
  presenter: text("presenter").notNull(),
  rubric: text("rubric").notNull(),
  thumbnail: text("thumbnail").notNull(),
  videoUrl: text("video_url").notNull().default(""),
  audioUrl: text("audio_url").notNull().default(""),
  summary: text("summary").notNull(),
  keyPoints: text("key_points", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Publications audio autonomes (bulletins radio, podcasts, interviews audio MP3/MP4/WAV…). */
export const audios = sqliteTable("audios", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  rubric: text("rubric").notNull().default("Actualité locale"),
  speaker: text("speaker").notNull().default("Rédaction ZEINI CANAL INFO"),
  duration: text("duration").notNull().default(""),
  publishedAt: text("published_at").notNull().default("À l'instant"),
  audioUrl: text("audio_url").notNull(),
  coverImage: text("cover_image").notNull().default(""),
  description: text("description").notNull().default(""),
  isRadioLive: integer("is_radio_live", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

export const tickerItems = sqliteTable("ticker_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  badge: text("badge").notNull(),
  urgent: integer("urgent", { mode: "boolean" }).notNull().default(false),
  text: text("text").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const scheduleItems = sqliteTable("schedule_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  timeLabel: text("time_label").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const subscribers = sqliteTable(
  "subscribers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    locale: text("locale").notNull().default("FR"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
  },
  (table) => [uniqueIndex("subscribers_email_unique").on(table.email)],
);

export const tips = sqliteTable("tips", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().default(""),
  location: text("location").notNull().default(""),
  message: text("message").notNull(),
  status: text("status").notNull().default("nouveau"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

/** Correspondance officielle adressée à la rédaction / direction. */
export const correspondences = sqliteTable("correspondences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  senderName: text("sender_name").notNull().default(""),
  senderEmail: text("sender_email").notNull().default(""),
  subject: text("subject").notNull().default(""),
  message: text("message").notNull(),
  status: text("status").notNull().default("non_lu"), // "non_lu" | "lu" | "traite"
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

/** Commentaires des lecteurs sur les articles. */
/** Compteur "J'aime" par article (1 clic par appareil). */
export const likes = sqliteTable(
  "likes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    articleId: text("article_id").notNull(),
    deviceKey: text("device_key").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
  },
  (table) => [uniqueIndex("likes_article_device_unique").on(table.articleId, table.deviceKey)],
);

export const comments = sqliteTable("comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  articleId: text("article_id").notNull(),
  authorName: text("author_name").notNull(),
  content: text("content").notNull(),
  status: text("status").notNull().default("approved"), // "approved" | "pending" | "hidden"
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

/** Historique des notifications push & alertes envoyées par la rédaction. */
export const pushNotifications = sqliteTable("push_notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  targetUrl: text("target_url").notNull().default("/"),
  urgent: integer("urgent", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

export const bookmarks = sqliteTable(
  "bookmarks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    deviceKey: text("device_key").notNull(),
    articleId: text("article_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
  },
  (table) => [uniqueIndex("bookmarks_device_article_unique").on(table.deviceKey, table.articleId)],
);

/** Comptes administrateurs : le propriétaire (owner) ajoute les autres admins. */
export const admins = sqliteTable(
  "admins",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("admin"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(nowDefault),
  },
  (table) => [uniqueIndex("admins_email_unique").on(table.email)],
);

export const radioState = sqliteTable("radio_state", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  isOnAir: integer("is_on_air", { mode: "boolean" }).notNull().default(true),
  listeners: integer("listeners").notNull().default(4820),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(nowDefault),
});

export type Article = typeof articles.$inferSelect;
export type ArticleType = typeof articleTypes.$inferSelect;
export type Broadcast = typeof broadcasts.$inferSelect;
export type AudioItem = typeof audios.$inferSelect;
export type TickerItem = typeof tickerItems.$inferSelect;
export type ScheduleItem = typeof scheduleItems.$inferSelect;
