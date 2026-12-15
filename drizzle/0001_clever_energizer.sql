CREATE TABLE `live_queue_entries` (
	`queue_number` integer PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`provider` text NOT NULL,
	`provider_payment_id` text NOT NULL,
	`paid_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `live_queue_attempt_unique` ON `live_queue_entries` (`attempt_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `live_queue_payment_unique` ON `live_queue_entries` (`provider`,`provider_payment_id`);