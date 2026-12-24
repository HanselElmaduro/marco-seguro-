CREATE TABLE `crm_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password` text NOT NULL,
	`role` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `crm_accounts_username_unique` ON `crm_accounts` (`username`);--> statement-breakpoint
CREATE TABLE `crm_attempts` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `web_galleries` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`description` text NOT NULL,
	`published` integer DEFAULT false NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `crm_sessions` (
	`digest` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`account`) REFERENCES `crm_accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessions_account` ON `crm_sessions` (`account`);--> statement-breakpoint
CREATE INDEX `sessions_expiration` ON `crm_sessions` (`expires`);--> statement-breakpoint
CREATE TABLE `web_uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`gallery` text NOT NULL,
	`mime` text NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`gallery`) REFERENCES `web_galleries`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `web_gallery_uploads` ON `web_uploads` (`gallery`);