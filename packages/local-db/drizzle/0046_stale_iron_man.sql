CREATE TABLE `tickets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`jira_key` text,
	`color` text NOT NULL,
	`tab_order` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `workspaces` ADD `ticket_id` text REFERENCES tickets(id);--> statement-breakpoint
CREATE INDEX `workspaces_ticket_id_idx` ON `workspaces` (`ticket_id`);