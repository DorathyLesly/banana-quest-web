CREATE TABLE `password_resets` (
	`email_hash` text PRIMARY KEY NOT NULL,
	`username` text,
	`challenge_hash` text NOT NULL,
	`code_hash` text NOT NULL,
	`expires` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`username`) REFERENCES `players`(`username`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `password_resets_expires` ON `password_resets` (`expires`);