import { it, expect } from 'vitest';
import { createDb, migrateDb } from './db/index';
import { DEFAULT_PROFILE, getProfile, saveProfile } from './profile';

it('returns defaults and creates the profile row', () => {
	const db = createDb(':memory:');
	migrateDb(db);

	expect(getProfile(db)).toEqual(DEFAULT_PROFILE);
	expect(getProfile(db)).toEqual(DEFAULT_PROFILE);
});

it('saves and reads back the profile', () => {
	const db = createDb(':memory:');
	migrateDb(db);

	saveProfile({ ...DEFAULT_PROFILE, servings: 4, allergens: ['milk'] }, db);
	expect(getProfile(db)).toMatchObject({
		servings: 4,
		allergens: ['milk'],
		meals: DEFAULT_PROFILE.meals
	});

	saveProfile({ ...DEFAULT_PROFILE, servings: 1 }, db);
	expect(getProfile(db).servings).toBe(1);
	expect(getProfile(db).allergens).toEqual([]);
});
