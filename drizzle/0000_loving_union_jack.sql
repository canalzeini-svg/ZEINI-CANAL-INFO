CREATE TABLE `articles` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`subtitle` text NOT NULL,
	`rubric` text NOT NULL,
	`author` text NOT NULL,
	`location` text NOT NULL,
	`published_at` text NOT NULL,
	`published_order` integer DEFAULT 0 NOT NULL,
	`read_time` text NOT NULL,
	`featured` integer DEFAULT false NOT NULL,
	`image` text NOT NULL,
	`image_caption` text DEFAULT '' NOT NULL,
	`content` text DEFAULT '[]' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `bookmarks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`device_key` text NOT NULL,
	`article_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bookmarks_device_article_unique` ON `bookmarks` (`device_key`,`article_id`);--> statement-breakpoint
CREATE TABLE `broadcasts` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`show_name` text NOT NULL,
	`duration` text NOT NULL,
	`published_at` text NOT NULL,
	`is_live` integer DEFAULT false NOT NULL,
	`viewers` text DEFAULT '' NOT NULL,
	`presenter` text NOT NULL,
	`rubric` text NOT NULL,
	`thumbnail` text NOT NULL,
	`summary` text NOT NULL,
	`key_points` text DEFAULT '[]' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `radio_state` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`is_on_air` integer DEFAULT true NOT NULL,
	`listeners` integer DEFAULT 4820 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `schedule_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`time_label` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscribers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`locale` text DEFAULT 'FR' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscribers_email_unique` ON `subscribers` (`email`);--> statement-breakpoint
CREATE TABLE `ticker_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`badge` text NOT NULL,
	`urgent` integer DEFAULT false NOT NULL,
	`text` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tips` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'nouveau' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
