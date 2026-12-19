/**
 * Instructions DDL exécutées automatiquement au premier accès à Cloudflare D1.
 * `IF NOT EXISTS` rend l'opération idempotente : les tables déjà créées
 * (manuellement ou par un appel précédent) ne sont pas recréées.
 */
export const SCHEMA_STATEMENTS: string[] = [
  "CREATE TABLE IF NOT EXISTS `admins` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `email` text NOT NULL, `password_hash` text NOT NULL, `role` text DEFAULT 'admin' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `admins_email_unique` ON `admins` (`email`)",
  "CREATE TABLE IF NOT EXISTS `article_types` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `name` text NOT NULL, `slug` text NOT NULL, `description` text DEFAULT '' NOT NULL, `icon` text DEFAULT '📰' NOT NULL, `color` text DEFAULT '#077EC0' NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `article_types_slug_unique` ON `article_types` (`slug`)",
  "CREATE TABLE IF NOT EXISTS `articles` (`id` text PRIMARY KEY NOT NULL, `title` text NOT NULL, `subtitle` text NOT NULL, `rubric` text NOT NULL, `author` text NOT NULL, `location` text NOT NULL, `published_at` text NOT NULL, `published_order` integer DEFAULT 0 NOT NULL, `read_time` text NOT NULL, `featured` integer DEFAULT false NOT NULL, `image` text NOT NULL, `image_caption` text DEFAULT '' NOT NULL, `content` text DEFAULT '[]' NOT NULL, `tags` text DEFAULT '[]' NOT NULL, `type_id` integer, `views` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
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

/**
 * Ajoute la colonne `type_id` aux articles existants (bases créées avant
 * l'introduction des types d'articles). Ignore l'erreur si la colonne existe.
 */
export async function ensureArticleTypeColumn(run: (sql: string) => Promise<unknown>) {
  try {
    await run("ALTER TABLE `articles` ADD COLUMN `type_id` integer");
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.toLowerCase().includes("duplicate column")) {
      throw error;
    }
  }
}
