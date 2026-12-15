CREATE TABLE `admin_notification_reads` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` text NOT NULL,
	`admin_email` text NOT NULL,
	`read_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_notification_read_unique` ON `admin_notification_reads` (`event_id`,`admin_email`);