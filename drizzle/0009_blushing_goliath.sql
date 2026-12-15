ALTER TABLE `customer_login_challenges` ADD `login_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `customer_login_challenges_login_id_unique` ON `customer_login_challenges` (`login_id`);