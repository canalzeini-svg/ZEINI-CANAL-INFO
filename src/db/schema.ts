import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const nowDefault = sql`(unixepoch())`;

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
  content: text("content", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  typeId: integer("type_id"),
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
  summary: text("summary").notNull(),
  keyPoints: text("key_points", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  sortOrder: integer("sort_order").notNull().default(0),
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
export type TickerItem = typeof tickerItems.$inferSelect;
export type ScheduleItem = typeof scheduleItems.$inferSelect;
