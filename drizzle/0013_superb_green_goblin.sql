CREATE TABLE `website_brochure_leads` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`token_hash` text NOT NULL,
	`unsubscribe_hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	`requested_at` integer NOT NULL,
	`last_attempt` integer NOT NULL,
	`verification_sent_at` integer,
	`verified_at` integer,
	`brochure_sent_at` integer,
	`stopped_at` integer,
	`consent_version` text NOT NULL,
	`selection_json` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `website_brochure_leads_email_unique` ON `website_brochure_leads` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `website_brochure_leads_token_hash_unique` ON `website_brochure_leads` (`token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `website_brochure_leads_unsubscribe_hash_unique` ON `website_brochure_leads` (`unsubscribe_hash`);