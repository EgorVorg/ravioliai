import { it, expect } from 'vitest';
import { createDb, migrateDb } from './index';
import { planSlots } from './schema';

it('applies migrations and enforces foreign keys', () => {
	const db = createDb(':memory:');
	migrateDb(db);
	expect(() =>
		db
			.insert(planSlots)
			.values({ planId: 'missing', dayIndex: 0, meal: 'lunch', recipeId: 'missing' })
			.run()
	).toThrow();
});
