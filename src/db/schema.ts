import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const articles = pgTable("articles", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  rubric: text("rubric").notNull(),
  author: text("author").notNull(),
  location: text("location").notNull(),
  publishedAt: text("published_at").notNull(),
  publishedOrder: integer("published_order").notNull().default(0),
  readTime: text("read_time").notNull(),
  featured: boolean("featured").notNull().default(false),
  image: text("image").notNull(),
  imageCaption: text("image_caption").notNull().default(""),
  content: jsonb("content").$type<string[]>().notNull().default([]),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  views: integer("views").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const broadcasts = pgTable("broadcasts", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  showName: text("show_name").notNull(),
  duration: text("duration").notNull(),
  publishedAt: text("published_at").notNull(),
  isLive: boolean("is_live").notNull().default(false),
  viewers: text("viewers").notNull().default(""),
  presenter: text("presenter").notNull(),
  rubric: text("rubric").notNull(),
  thumbnail: text("thumbnail").notNull(),
  summary: text("summary").notNull(),
  keyPoints: jsonb("key_points").$type<string[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const tickerItems = pgTable("ticker_items", {
  id: serial("id").primaryKey(),
  badge: text("badge").notNull(),
  urgent: boolean("urgent").notNull().default(false),
  text: text("text").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const scheduleItems = pgTable("schedule_items", {
  id: serial("id").primaryKey(),
  timeLabel: text("time_label").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const subscribers = pgTable(
  "subscribers",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    locale: text("locale").notNull().default("FR"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("subscribers_email_unique").on(table.email)],
);

export const tips = pgTable("tips", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().default(""),
  location: text("location").notNull().default(""),
  message: text("message").notNull(),
  status: text("status").notNull().default("nouveau"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: serial("id").primaryKey(),
    deviceKey: text("device_key").notNull(),
    articleId: text("article_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("bookmarks_device_article_unique").on(table.deviceKey, table.articleId)],
);

export const radioState = pgTable("radio_state", {
  id: serial("id").primaryKey(),
  isOnAir: boolean("is_on_air").notNull().default(true),
  listeners: integer("listeners").notNull().default(4820),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Article = typeof articles.$inferSelect;
export type Broadcast = typeof broadcasts.$inferSelect;
export type TickerItem = typeof tickerItems.$inferSelect;
export type ScheduleItem = typeof scheduleItems.$inferSelect;
