CREATE TABLE `standard_offer_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` text NOT NULL,
	`drawing_version` text NOT NULL,
	`collection_point` text NOT NULL,
	`returns_address` text NOT NULL,
	`return_estimate` text NOT NULL
);
