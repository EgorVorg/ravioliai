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
	likedCuisines: [],
	sex: null,
	age: null,
	heightCm: null,
	weightKg: null,
	activity: null,
	goal: null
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
			likedCuisines: row.likedCuisines,
			sex: row.sex,
			age: row.age,
			heightCm: row.heightCm,
			weightKg: row.weightKg,
			activity: row.activity,
			goal: row.goal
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

export function getOnboardingCompletedAt(db: Db = getDb()): Date | null {
	const row = db
		.select({ onboardingCompletedAt: profileTable.onboardingCompletedAt })
		.from(profileTable)
		.where(eq(profileTable.id, 1))
		.get();
	return row?.onboardingCompletedAt ?? null;
}

export function setOnboardingCompletedAt(value: Date | null, db: Db = getDb()): void {
	db.update(profileTable)
		.set({ onboardingCompletedAt: value, updatedAt: new Date() })
		.where(eq(profileTable.id, 1))
		.run();
}
