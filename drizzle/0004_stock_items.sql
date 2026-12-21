CREATE TABLE `stock_items` (
	`ingredient_id` text PRIMARY KEY NOT NULL,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE cascade
);
