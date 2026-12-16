import { eq } from 'drizzle-orm';
import type { ProfileSnapshot } from '../domain/types';
import type { Db } from './db/index';
import { getDb } from './db/index';
import { profile as profileTable } from './db/schema';

export const DEFAULT_PROFILE: ProfileSnapshot = {
	servings: 2,
	meals: ['breakfast', 'lunch', 'dinner'],
	diet: 'none',
	maxCookTimeMin: null,
	allergens: [],
	likedIngredientIds: [],
	dislikedIngredientIds: [],
	likedCuisines: []
};

export function getProfile(db: Db = getDb()): ProfileSnapshot {
	const row = db.select().from(profileTable).where(eq(profileTable.id, 1)).get();
	if (row) {
		return {
			servings: row.servings,
			meals: row.meals,
			diet: row.diet,
			maxCookTimeMin: row.maxCookTimeMin,
			allergens: row.allergens,
			likedIngredientIds: row.likedIngredientIds,
			dislikedIngredientIds: row.dislikedIngredientIds,
			likedCuisines: row.likedCuisines
		};
	}
	saveProfile(DEFAULT_PROFILE, db);
	return structuredClone(DEFAULT_PROFILE);
}

export function saveProfile(input: ProfileSnapshot, db: Db = getDb()): void {
	const row = { id: 1, ...input, updatedAt: new Date() };
	db.insert(profileTable)
		.values(row)
		.onConflictDoUpdate({ target: profileTable.id, set: row })
		.run();
}
