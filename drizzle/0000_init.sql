CREATE TABLE `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`servings` integer NOT NULL,
	`meals` text NOT NULL,
	`diet` text NOT NULL,
	`max_cook_time_min` integer,
	`allergens` text NOT NULL,
	`liked_ingredient_ids` text NOT NULL,
	`disliked_ingredient_ids` text NOT NULL,
	`liked_cuisines` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`default_unit` text NOT NULL,
	`allergens` text NOT NULL,
	`synonyms` text NOT NULL,
	`substitutes` text NOT NULL,
	`pantry` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ingredients_name_unique` ON `ingredients` (`name`);
--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`meal_types` text NOT NULL,
	`cuisine` text NOT NULL,
	`cook_time_min` integer NOT NULL,
	`servings` integer NOT NULL,
	`steps` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `recipes_title_unique` ON `recipes` (`title`);
--> statement-breakpoint
CREATE TABLE `recipe_ingredients` (
	`recipe_id` text NOT NULL,
	`ingredient_id` text NOT NULL,
	`amount` real,
	`unit` text NOT NULL,
	`note` text,
	PRIMARY KEY(`recipe_id`, `ingredient_id`),
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`week_start` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`seed` integer,
	`profile_snapshot` text,
	`ready_at` integer,
	`pending_attempt_id` text,
	`pending_seed` integer,
	`pending_snapshot` text,
	`pending_requested_at` integer,
	`last_error` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `plan_slots` (
	`plan_id` text NOT NULL,
	`day_index` integer NOT NULL,
	`meal` text NOT NULL,
	`recipe_id` text NOT NULL,
	PRIMARY KEY(`plan_id`, `day_index`, `meal`),
	FOREIGN KEY (`plan_id`) REFERENCES `plans`(`week_start`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE no action
);
