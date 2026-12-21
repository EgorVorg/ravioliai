import { afterAll, beforeAll, expect, it } from 'vitest';
import { loadCatalog } from '$lib/server/catalog';
import { getDb, migrateDb } from '$lib/server/db/index';
import { getPlanSlots, runPlanAttempt, startPlanAttempt } from '$lib/server/plan-service';
import { getProfile } from '$lib/server/profile';
import { seedDatabase } from '$lib/server/seed';
import { load } from './+page.server';

const previousDatabasePath = process.env.DATABASE_PATH;

beforeAll(() => {
	process.env.DATABASE_PATH = ':memory:';
	const db = getDb();
	migrateDb(db);
	seedDatabase(db);
	const { attemptId } = startPlanAttempt('2026-12-21', getProfile(db), { db });
	expect(runPlanAttempt('2026-12-21', attemptId, loadCatalog(db), { db })).toBe('ready');
});

afterAll(() => {
	if (previousDatabasePath === undefined) delete process.env.DATABASE_PATH;
	else process.env.DATABASE_PATH = previousDatabasePath;
});

it('preloads recipe details for unique plan slots', async () => {
	const slots = getPlanSlots('2026-12-21');
	const data = await load({ url: new URL('http://localhost/?week=2026-12-21') } as never);
	const ids = [...new Set(slots.map((slot) => slot.recipeId))].sort();
	expect(Object.keys(data.recipeDetails).sort()).toEqual(ids);
	for (const id of ids) {
		expect(data.recipeDetails[id]).toEqual(
			expect.objectContaining({
				id,
				ingredients: expect.any(Array),
				steps: expect.any(Array),
				profileServings: expect.any(Number)
			})
		);
	}
});
