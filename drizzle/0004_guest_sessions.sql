CREATE TABLE `guest_sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`game` text,
	`revision` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `guest_sessions_expires` ON `guest_sessions` (`expires`);