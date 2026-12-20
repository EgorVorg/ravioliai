import { it, expect } from 'vitest';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { createDb, migrateDb, type Db } from './db/index';
import {
	DEFAULT_PROFILE,
	getOnboardingCompletedAt,
	getProfile,
	saveProfile,
	setOnboardingCompletedAt
} from './profile';

function freshDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	return db;
}

it('returns defaults and creates the profile row', () => {
	const db = freshDb();

	expect(getProfile(db)).toEqual(DEFAULT_PROFILE);
	expect(getProfile(db)).toEqual(DEFAULT_PROFILE);
});

it('saves and reads back the profile', () => {
	const db = freshDb();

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

it('stores body parameters and onboarding completion separately', () => {
	const db = freshDb();
	const base = getProfile(db);
	saveProfile(
		{
			...base,
			sex: 'female',
			age: 30,
			heightCm: 165,
			weightKg: 65,
			activity: 'moderate',
			goal: 'lose',
			likedIngredientIds: ['tomato']
		},
		db
	);
	expect(getProfile(db)).toMatchObject({
		sex: 'female',
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate',
		goal: 'lose',
		likedIngredientIds: ['tomato']
	});
	expect(getOnboardingCompletedAt(db)).toBeNull();
	const completedAt = new Date('2026-12-20T05:00:00Z');
	setOnboardingCompletedAt(completedAt, db);
	expect(getOnboardingCompletedAt(db)?.getTime()).toBe(completedAt.getTime());
	saveProfile({ ...getProfile(db), servings: 1 }, db);
	expect(getOnboardingCompletedAt(db)?.getTime()).toBe(completedAt.getTime());
});

it('marks pre-existing profiles as onboarded during migration', () => {
	const oldRoot = mkdtempSync(join(tmpdir(), 'ravioli-migrations-'));
	try {
		const oldDir = join(oldRoot, 'drizzle');
		cpSync('drizzle', oldDir, { recursive: true });
		const journalPath = join(oldDir, 'meta', '_journal.json');
		const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
		journal.entries = journal.entries.filter((entry: { idx: number }) => entry.idx < 3);
		writeFileSync(journalPath, JSON.stringify(journal));

		const db = createDb(':memory:');
		migrateDb(db, oldDir);
		db.run(
			sql.raw(
				`insert into profile
				(id, servings, meals, diet, max_cook_time_min, allergens, liked_ingredient_ids, disliked_ingredient_ids, liked_cuisines, updated_at)
				values (1, 2, '["breakfast"]', 'none', null, '[]', '[]', '[]', '[]', 1700000000000)`
			)
		);
		migrateDb(db);

		expect(getOnboardingCompletedAt(db)?.getTime()).toBe(1700000000000);
		expect(getProfile(db).sex).toBeNull();
		expect(getProfile(db).meals).toEqual(['breakfast']);
	} finally {
		rmSync(oldRoot, { recursive: true, force: true });
	}
});
