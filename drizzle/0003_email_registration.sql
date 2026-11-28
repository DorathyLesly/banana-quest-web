CREATE TABLE `email_registrations` (
	`email` text PRIMARY KEY NOT NULL,
	`challenge_hash` text NOT NULL,
	`code_hash` text NOT NULL,
	`expires` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL
);
