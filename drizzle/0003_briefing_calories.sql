ALTER TABLE `profile` ADD `sex` text;
--> statement-breakpoint
ALTER TABLE `profile` ADD `age` integer;
--> statement-breakpoint
ALTER TABLE `profile` ADD `height_cm` integer;
--> statement-breakpoint
ALTER TABLE `profile` ADD `weight_kg` real;
--> statement-breakpoint
ALTER TABLE `profile` ADD `activity` text;
--> statement-breakpoint
ALTER TABLE `profile` ADD `goal` text;
--> statement-breakpoint
ALTER TABLE `profile` ADD `onboarding_completed_at` integer;
--> statement-breakpoint
UPDATE `profile` SET `onboarding_completed_at` = `updated_at` WHERE `onboarding_completed_at` IS NULL;
