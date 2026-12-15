CREATE TABLE `customer_access_links` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`queue_number` integer NOT NULL,
	`email` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text
);
