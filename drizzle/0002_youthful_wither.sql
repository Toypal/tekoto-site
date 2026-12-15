CREATE TABLE `contact_verifications` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`email_verified_at` text,
	`phone_verified_at` text,
	`email_sent_at` text,
	`sms_sent_at` text,
	`email_sends` integer DEFAULT 0 NOT NULL,
	`sms_sends` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `checkout_attempts` ADD `customer_phone` text;