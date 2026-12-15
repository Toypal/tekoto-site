CREATE TABLE `customer_mail_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`queue_number` integer NOT NULL,
	`recipient` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`status` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `order_workflows` (
	`queue_number` integer PRIMARY KEY NOT NULL,
	`state_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tracking_deliveries` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`provider` text NOT NULL,
	`status` text NOT NULL,
	`detail` text NOT NULL,
	`updated_at` text NOT NULL
);
