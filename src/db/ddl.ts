/**
 * Instructions DDL exécutées automatiquement au premier accès à Cloudflare D1.
 * `IF NOT EXISTS` rend l'opération idempotente : les tables déjà créées
 * (manuellement ou par un appel précédent) ne sont pas recréées.
 */
export const SCHEMA_STATEMENTS: string[] = [
  "CREATE TABLE IF NOT EXISTS `site_settings` (`key` text PRIMARY KEY NOT NULL, `value` text NOT NULL, `updated_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `media_files` (`id` text PRIMARY KEY NOT NULL, `kind` text NOT NULL, `mime_type` text NOT NULL, `file_name` text DEFAULT '' NOT NULL, `byte_size` integer DEFAULT 0 NOT NULL, `chunk_count` integer DEFAULT 0 NOT NULL, `width` integer, `height` integer, `duration_sec` integer, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `media_chunks` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `media_id` text NOT NULL, `chunk_index` integer NOT NULL, `data_b64` text NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `media_chunks_media_idx_unique` ON `media_chunks` (`media_id`, `chunk_index`)",
  "CREATE TABLE IF NOT EXISTS `images` (`id` text PRIMARY KEY NOT NULL, `title` text DEFAULT '' NOT NULL, `caption` text DEFAULT '' NOT NULL, `file_name` text DEFAULT '' NOT NULL, `mime_type` text DEFAULT 'image/jpeg' NOT NULL, `url` text NOT NULL, `width` integer, `height` integer, `byte_size` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `admins` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `email` text NOT NULL, `password_hash` text NOT NULL, `role` text DEFAULT 'admin' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `admins_email_unique` ON `admins` (`email`)",
  "CREATE TABLE IF NOT EXISTS `article_types` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `name` text NOT NULL, `slug` text NOT NULL, `description` text DEFAULT '' NOT NULL, `icon` text DEFAULT '📰' NOT NULL, `color` text DEFAULT '#077EC0' NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `article_types_slug_unique` ON `article_types` (`slug`)",
  "CREATE TABLE IF NOT EXISTS `articles` (`id` text PRIMARY KEY NOT NULL, `title` text NOT NULL, `subtitle` text NOT NULL, `rubric` text NOT NULL, `author` text NOT NULL, `location` text NOT NULL, `published_at` text NOT NULL, `published_order` integer DEFAULT 0 NOT NULL, `read_time` text NOT NULL, `featured` integer DEFAULT false NOT NULL, `image` text NOT NULL, `image_caption` text DEFAULT '' NOT NULL, `image_fit` text DEFAULT 'cover' NOT NULL, `video_url` text DEFAULT '' NOT NULL, `video_title` text DEFAULT '' NOT NULL, `audio_url` text DEFAULT '' NOT NULL, `audio_title` text DEFAULT '' NOT NULL, `content` text DEFAULT '[]' NOT NULL, `tags` text DEFAULT '[]' NOT NULL, `status` text DEFAULT 'published' NOT NULL, `type_id` integer, `archived` integer DEFAULT false NOT NULL, `views` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `bookmarks` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `device_key` text NOT NULL, `article_id` text NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `bookmarks_device_article_unique` ON `bookmarks` (`device_key`, `article_id`)",
  "CREATE TABLE IF NOT EXISTS `broadcasts` (`id` text PRIMARY KEY NOT NULL, `title` text NOT NULL, `show_name` text NOT NULL, `duration` text NOT NULL, `published_at` text NOT NULL, `is_live` integer DEFAULT false NOT NULL, `viewers` text DEFAULT '' NOT NULL, `presenter` text NOT NULL, `rubric` text NOT NULL, `thumbnail` text NOT NULL, `video_url` text DEFAULT '' NOT NULL, `audio_url` text DEFAULT '' NOT NULL, `summary` text NOT NULL, `key_points` text DEFAULT '[]' NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `audios` (`id` text PRIMARY KEY NOT NULL, `title` text NOT NULL, `rubric` text DEFAULT 'Actualité locale' NOT NULL, `speaker` text DEFAULT 'Rédaction ZEINI CANAL INFO' NOT NULL, `duration` text DEFAULT '' NOT NULL, `published_at` text DEFAULT 'À l''instant' NOT NULL, `audio_url` text NOT NULL, `cover_image` text DEFAULT '' NOT NULL, `description` text DEFAULT '' NOT NULL, `is_radio_live` integer DEFAULT false NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `radio_state` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `is_on_air` integer DEFAULT true NOT NULL, `listeners` integer DEFAULT 4820 NOT NULL, `updated_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `schedule_items` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `time_label` text NOT NULL, `title` text NOT NULL, `description` text NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `subscribers` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `email` text NOT NULL, `locale` text DEFAULT 'FR' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `subscribers_email_unique` ON `subscribers` (`email`)",
  "CREATE TABLE IF NOT EXISTS `ticker_items` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `badge` text NOT NULL, `urgent` integer DEFAULT false NOT NULL, `text` text NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `tips` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `name` text DEFAULT '' NOT NULL, `location` text DEFAULT '' NOT NULL, `message` text NOT NULL, `status` text DEFAULT 'nouveau' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `correspondences` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `sender_name` text DEFAULT '' NOT NULL, `sender_email` text DEFAULT '' NOT NULL, `subject` text DEFAULT '' NOT NULL, `message` text NOT NULL, `status` text DEFAULT 'non_lu' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `likes` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `article_id` text NOT NULL, `device_key` text NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `likes_article_device_unique` ON `likes` (`article_id`, `device_key`)",
  "CREATE TABLE IF NOT EXISTS `comments` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `article_id` text NOT NULL, `author_name` text NOT NULL, `content` text NOT NULL, `status` text DEFAULT 'approved' NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
  "CREATE TABLE IF NOT EXISTS `push_notifications` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `title` text NOT NULL, `body` text NOT NULL, `target_url` text DEFAULT '/' NOT NULL, `urgent` integer DEFAULT false NOT NULL, `created_at` integer DEFAULT (unixepoch()) NOT NULL)",
];

const EXTRA_COLUMNS: { table: string; definition: string }[] = [
  { table: "articles", definition: "`type_id` integer" },
  { table: "articles", definition: "`image_fit` text DEFAULT 'cover' NOT NULL" },
  { table: "articles", definition: "`video_url` text DEFAULT '' NOT NULL" },
  { table: "articles", definition: "`video_title` text DEFAULT '' NOT NULL" },
  { table: "articles", definition: "`audio_url` text DEFAULT '' NOT NULL" },
  { table: "articles", definition: "`audio_title` text DEFAULT '' NOT NULL" },
  { table: "articles", definition: "`status` text DEFAULT 'published' NOT NULL" },
  { table: "articles", definition: "`archived` integer DEFAULT false NOT NULL" },
  { table: "broadcasts", definition: "`video_url` text DEFAULT '' NOT NULL" },
  { table: "broadcasts", definition: "`audio_url` text DEFAULT '' NOT NULL" },
];

/**
 * Ajoute les nouvelles colonnes aux tables existantes sans supprimer les données.
 */
export async function ensureMigratedColumns(run: (sql: string) => Promise<unknown>) {
  for (const col of EXTRA_COLUMNS) {
    try {
      await run(`ALTER TABLE \`${col.table}\` ADD COLUMN ${col.definition}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!message.toLowerCase().includes("duplicate column")) {
        throw error;
      }
    }
  }
}
