ALTER TABLE `promo_settings` ADD `discount_pence` integer DEFAULT 200000 NOT NULL;--> statement-breakpoint
ALTER TABLE `promo_settings` ADD `max_redemptions` integer;--> statement-breakpoint
ALTER TABLE `promo_settings` ADD `created_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
INSERT INTO `promo_settings` (`code`, `enabled`, `discount_pence`, `max_redemptions`, `created_at`, `updated_at`)
VALUES ('TEKOTO2000', 1, 200000, NULL, datetime('now'), datetime('now'))
ON CONFLICT(`code`) DO UPDATE SET `discount_pence` = 200000, `max_redemptions` = NULL, `updated_at` = datetime('now');
