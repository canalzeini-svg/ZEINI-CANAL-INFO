CREATE TABLE `article_types` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`icon` text DEFAULT '📰' NOT NULL,
	`color` text DEFAULT '#077EC0' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `article_types_slug_unique` ON `article_types` (`slug`);--> statement-breakpoint
ALTER TABLE `articles` ADD `type_id` integer;