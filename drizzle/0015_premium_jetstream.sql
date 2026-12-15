CREATE TABLE `ops_actions` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_approvals` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`scenario_id` text NOT NULL,
	`stage_id` text NOT NULL,
	`quote_id` text NOT NULL,
	`rationale` text NOT NULL,
	`actor` text NOT NULL,
	`approved_at` text NOT NULL,
	`active` integer NOT NULL,
	`superseded_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ops_one_active_approval` ON `ops_approvals` (`batch_id`,`scenario_id`,`stage_id`) WHERE active=1;--> statement-breakpoint
CREATE TABLE `ops_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`details_json` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	`content_base64` text
);
--> statement-breakpoint
CREATE TABLE `ops_milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	`evidence_key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ops_payments_evidence_key_unique` ON `ops_payments` (`evidence_key`);--> statement-breakpoint
CREATE TABLE `ops_quote_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_quotes` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_rates` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_receipt_links` (
	`receipt_id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`linked_at` text NOT NULL,
	`actor` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_scenarios` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ops_suppliers` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
