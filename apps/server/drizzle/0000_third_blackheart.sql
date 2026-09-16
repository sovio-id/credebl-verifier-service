CREATE TABLE `app_identifiers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`identifier` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `app_identifiers_name_unique` ON `app_identifiers` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `app_identifiers_identifier_unique` ON `app_identifiers` (`identifier`);--> statement-breakpoint
CREATE INDEX `app_identifiers_name_idx` ON `app_identifiers` (`name`);--> statement-breakpoint
CREATE INDEX `app_identifiers_identifier_idx` ON `app_identifiers` (`identifier`);--> statement-breakpoint
CREATE TABLE `verification_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`thread_id` text NOT NULL,
	`state` text DEFAULT '' NOT NULL,
	`is_ack_received` integer DEFAULT false NOT NULL,
	`ack_time` integer,
	`is_deleted` integer DEFAULT false NOT NULL,
	`is_response_fetched` integer DEFAULT false NOT NULL,
	`response_fetched_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `verification_sessions_thread_id_unique` ON `verification_sessions` (`thread_id`);--> statement-breakpoint
CREATE INDEX `verification_sessions_state_idx` ON `verification_sessions` (`state`);--> statement-breakpoint
CREATE INDEX `verification_sessions_is_deleted_idx` ON `verification_sessions` (`is_deleted`);