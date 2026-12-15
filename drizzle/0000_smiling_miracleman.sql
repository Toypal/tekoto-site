CREATE TABLE `checkout_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`provider_reference` text,
	`customer_name` text NOT NULL,
	`customer_email` text NOT NULL,
	`selection_json` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `checkout_attempts_provider_reference_unique` ON `checkout_attempts` (`provider_reference`);--> statement-breakpoint
CREATE TABLE `queue_entries` (
	`queue_number` integer PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`provider` text NOT NULL,
	`provider_payment_id` text NOT NULL,
	`paid_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `queue_attempt_unique` ON `queue_entries` (`attempt_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `queue_payment_unique` ON `queue_entries` (`provider`,`provider_payment_id`);