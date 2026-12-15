CREATE TABLE `reservation_accounts` (
	`queue_number` integer PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`state_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reservation_accounts_attempt_id_unique` ON `reservation_accounts` (`attempt_id`);--> statement-breakpoint
CREATE TABLE `reservation_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`queue_number` integer NOT NULL,
	`stage` text NOT NULL,
	`provider` text NOT NULL,
	`amount` integer NOT NULL,
	`status` text NOT NULL,
	`request_json` text NOT NULL,
	`provider_reference` text,
	`checkout_url` text,
	`provider_payment_id` text,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`paid_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reservation_payments_provider_reference_unique` ON `reservation_payments` (`provider_reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `reservation_payments_provider_payment_id_unique` ON `reservation_payments` (`provider_payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `reservation_stage_active` ON `reservation_payments` (`queue_number`,`stage`) WHERE status IN ('creating','open','paid');