/**
 * Instructions DDL exécutées automatiquement au premier accès à Cloudflare D1.
 * `IF NOT EXISTS` rend l'opération idempotente : les tables déjà créées
 * (manuellement ou par un appel précédent) ne sont pas recréées.
 */
export const SCHEMA_STATEMENTS: string[] = [
  "CREATE TABLE IF NOT EXISTS `articles` (`id` text PRIMARY KEY NOT NULL, `title` text NOT NULL, `subtitle` text NOT NULL, `rubric` text NOT NULL, `author` text NOT NULL, `location` text NOT NULL, `published_at` text NOT NULL, `published_order` integer DEFAULT 0 NOT NULL, `read_time` text NOT NULL, `featured` integer DEFAULT false NOT NULL, `image` text NOT NULL, `image_caption` text DEFAULT '' NOT NULL, `content` text DEFAULT '[]' NOT NULL, `tags` text DEFAULT '[]' NOT NULL, `views` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `bookmarks` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `device_key` text NOT NULL, `article_id` text NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `bookmarks_device_article_unique` ON `bookmarks` (`device_key`, `article_id`)",
  "CREATE TABLE IF NOT EXISTS `broadcasts` (`id` text PRIMARY KEY NOT NULL, `title` text NOT NULL, `show_name` text NOT NULL, `duration` text NOT NULL, `published_at` text NOT NULL, `is_live` integer DEFAULT false NOT NULL, `viewers` text DEFAULT '' NOT NULL, `presenter` text NOT NULL, `rubric` text NOT NULL, `thumbnail` text NOT NULL, `summary` text NOT NULL, `key_points` text DEFAULT '[]' NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `radio_state` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `is_on_air` integer DEFAULT true NOT NULL, `listeners` integer DEFAULT 4820 NOT NULL, `updated_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `schedule_items` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `time_label` text NOT NULL, `title` text NOT NULL, `description` text NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `subscribers` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `email` text NOT NULL, `locale` text DEFAULT 'FR' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `subscribers_email_unique` ON `subscribers` (`email`)",
  "CREATE TABLE IF NOT EXISTS `ticker_items` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `badge` text NOT NULL, `urgent` integer DEFAULT false NOT NULL, `text` text NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `tips` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `name` text DEFAULT '' NOT NULL, `location` text DEFAULT '' NOT NULL, `message` text NOT NULL, `status` text DEFAULT 'nouveau' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
];
