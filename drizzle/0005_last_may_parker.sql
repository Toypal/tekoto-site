CREATE TABLE `queue_confirmation_emails` (
	`queue_number` integer PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`recipient` text NOT NULL,
	`status` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `queue_confirmation_emails_reference_unique` ON `queue_confirmation_emails` (`reference`);