CREATE TABLE `exam_attempts` (
	`user_id` text NOT NULL,
	`attempt_id` text NOT NULL,
	`data` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `attempt_id`)
);
--> statement-breakpoint
CREATE INDEX `exam_attempts_user_updated_at` ON `exam_attempts` (`user_id`,`updated_at`);
--> statement-breakpoint
CREATE TABLE `exam_quotas` (
	`user_id` text NOT NULL,
	`day` text NOT NULL,
	`used` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `day`)
);
--> statement-breakpoint
CREATE TRIGGER exam_attempts_block_deleted_insert BEFORE INSERT ON exam_attempts
WHEN EXISTS (SELECT 1 FROM account_deletions WHERE user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'account_deleted');
END;
--> statement-breakpoint
CREATE TRIGGER exam_attempts_block_deleted_update BEFORE UPDATE ON exam_attempts
WHEN EXISTS (SELECT 1 FROM account_deletions WHERE user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'account_deleted');
END;
--> statement-breakpoint
CREATE TRIGGER exam_quotas_block_deleted_insert BEFORE INSERT ON exam_quotas
WHEN EXISTS (SELECT 1 FROM account_deletions WHERE user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'account_deleted');
END;
--> statement-breakpoint
CREATE TRIGGER exam_quotas_block_deleted_update BEFORE UPDATE ON exam_quotas
WHEN EXISTS (SELECT 1 FROM account_deletions WHERE user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'account_deleted');
END;
