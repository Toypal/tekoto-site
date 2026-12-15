CREATE TABLE `catalogue_limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`until_ms` integer NOT NULL,
	`hits` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `catalogue_requests` (
	`email` text PRIMARY KEY NOT NULL,
	`requested_at` integer NOT NULL,
	`last_attempt` integer NOT NULL,
	`sent_at` integer,
	`delivery_key` text NOT NULL,
	`source` text NOT NULL,
	`variant` text NOT NULL,
	`notice` text NOT NULL
);
