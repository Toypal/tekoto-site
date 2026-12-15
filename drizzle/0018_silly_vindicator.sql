CREATE TABLE `meta_form_leads` (
	`lead_id` text PRIMARY KEY NOT NULL,
	`form_id` text NOT NULL,
	`form_name` text NOT NULL,
	`created_at` text NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`van` text NOT NULL,
	`timing` text NOT NULL,
	`platform` text NOT NULL,
	`campaign_id` text NOT NULL,
	`campaign_name` text NOT NULL,
	`ad_id` text NOT NULL,
	`ad_name` text NOT NULL,
	`import_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meta_form_lead_id_unique` ON `meta_form_leads` (`lead_id`);--> statement-breakpoint
CREATE TABLE `meta_lead_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`filename` text NOT NULL,
	`actor` text NOT NULL,
	`imported_at` text NOT NULL,
	`submitted_count` integer NOT NULL,
	`new_count` integer NOT NULL
);
