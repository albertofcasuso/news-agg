CREATE TABLE `article_feeds` (
	`article_id` text NOT NULL,
	`feed_id` text NOT NULL,
	`external_id` text,
	`discovered_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	PRIMARY KEY(`article_id`, `feed_id`),
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`feed_id`) REFERENCES `feeds`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `article_feeds_lookup` ON `article_feeds` (`feed_id`,`article_id`);--> statement-breakpoint
CREATE INDEX `article_feeds_external` ON `article_feeds` (`feed_id`,`external_id`);--> statement-breakpoint
CREATE TABLE `articles` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`original_url` text NOT NULL,
	`normalized_url` text NOT NULL,
	`url_hash` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`author` text,
	`image_url` text,
	`language` text,
	`categories` text NOT NULL,
	`published_at` integer,
	`discovered_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`sort_at` integer GENERATED ALWAYS AS (coalesce(published_at, discovered_at)) VIRTUAL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `articles_url_hash` ON `articles` (`url_hash`);--> statement-breakpoint
CREATE INDEX `articles_order` ON `articles` (`sort_at`,`id`);--> statement-breakpoint
CREATE INDEX `articles_discovered` ON `articles` (`discovered_at`);--> statement-breakpoint
CREATE TABLE `feeds` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`origin` text NOT NULL,
	`name` text NOT NULL,
	`feed_url` text NOT NULL,
	`category` text,
	`language` text,
	`enabled` integer DEFAULT true NOT NULL,
	`fetch_interval_minutes` integer DEFAULT 15 NOT NULL,
	`last_attempt_at` integer,
	`last_successful_fetch_at` integer,
	`next_fetch_at` integer NOT NULL,
	`retry_not_before` integer,
	`consecutive_failures` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`etag` text,
	`last_modified` text,
	`validator_url` text,
	`lease_id` text,
	`lease_expires_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`origin`) REFERENCES `feed_origins`(`origin`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "feed_interval" CHECK("feeds"."fetch_interval_minutes" BETWEEN 5 AND 1440)
);
--> statement-breakpoint
CREATE INDEX `feeds_source` ON `feeds` (`source_id`);--> statement-breakpoint
CREATE INDEX `feeds_due` ON `feeds` (`enabled`,`archived_at`,`next_fetch_at`);--> statement-breakpoint
CREATE INDEX `feeds_origin` ON `feeds` (`origin`);--> statement-breakpoint
CREATE UNIQUE INDEX `feeds_active_url` ON `feeds` (`source_id`,`feed_url`) WHERE "feeds"."archived_at" IS NULL;--> statement-breakpoint
CREATE TABLE `feed_origins` (
	`origin` text PRIMARY KEY NOT NULL,
	`approved_at` integer NOT NULL,
	`approved_by` text NOT NULL,
	`revoked_at` integer,
	`revoked_by` text
);
--> statement-breakpoint
CREATE TABLE `ingestion_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`feed_id` text NOT NULL,
	`status` text NOT NULL,
	`trigger_type` text NOT NULL,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	`duration_ms` integer,
	`http_status` integer,
	`items_discovered` integer DEFAULT 0 NOT NULL,
	`items_inserted` integer DEFAULT 0 NOT NULL,
	`items_updated` integer DEFAULT 0 NOT NULL,
	`items_skipped` integer DEFAULT 0 NOT NULL,
	`error_code` text,
	`error_message` text,
	`attempt` integer DEFAULT 0 NOT NULL,
	`next_dispatch_at` integer,
	`next_attempt_at` integer,
	`lock_token` text,
	`lock_expires_at` integer,
	FOREIGN KEY (`feed_id`) REFERENCES `feeds`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "run_status" CHECK("ingestion_runs"."status" IN ('pending','running','success','not_modified','failed','skipped')),
	CONSTRAINT "run_trigger" CHECK("ingestion_runs"."trigger_type" IN ('scheduled','manual'))
);
--> statement-breakpoint
CREATE INDEX `runs_list` ON `ingestion_runs` (`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `runs_feed` ON `ingestion_runs` (`feed_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `runs_dispatch` ON `ingestion_runs` (`status`,`next_dispatch_at`);--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`website_url` text,
	`language` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`archived_at` integer
);
