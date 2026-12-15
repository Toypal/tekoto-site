CREATE TABLE `admin_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`queue_number` integer NOT NULL,
	`actor_email` text NOT NULL,
	`action` text NOT NULL,
	`details_json` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `live_queue_admin` (
	`queue_number` integer PRIMARY KEY NOT NULL,
	`stage` text DEFAULT 'queued' NOT NULL,
	`invited_at` text,
	`offer_due_at` text,
	`first_paid_at` text,
	`second_due_at` text,
	`second_paid_at` text,
	`final_due_at` text,
	`final_paid_at` text,
	`delivery_estimate` text,
	`refund_requested_at` text,
	`refund_provider_id` text,
	`refund_status` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `checkout_attempts` ADD `mode` text DEFAULT 'sandbox' NOT NULL;