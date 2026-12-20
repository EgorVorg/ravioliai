import { it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDb, migrateDb, type Db } from './db/index';
import { plans } from './db/schema';
import { seedDatabase } from './seed';
import { seedCatalog } from './seed-data/catalog';
import { getProfile, saveProfile } from './profile';
import { calculateCalorieTarget } from '../domain/calorie-target';
import {
	getPlanSlots,
	getPlanStatus,
	getPlanSummary,
	getShoppingList,
	recordPlanAttemptFailure,
	requestPlanGeneration,
	runPlanAttempt,
	startPlanAttempt
} from './plan-service';
import { summarizePlan } from './domain/summary';

function seededDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	seedDatabase(db);
	return db;
}

it('runs an attempt to ready with slots and a shopping list', () => {
	const db = seededDb();
	const { attemptId } = startPlanAttempt('2026-12-21', getProfile(db), { db });
	expect(getPlanStatus('2026-12-21', { db })?.generating).toBe(true);
	expect(runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db })).toBe('ready');
	expect(getPlanStatus('2026-12-21', { db })).toMatchObject({
		status: 'ready',
		active: true,
		generating: false,
		lastError: null
	});
	const slots = getPlanSlots('2026-12-21', { db });
	expect(slots).toHaveLength(21);
	expect(new Set(slots.map((s) => s.recipeId)).size).toBe(21);
	expect(slots.every((s) => s.caloriesPerServing > 0)).toBe(true);
	expect(getShoppingList('2026-12-21', { db })!.length).toBeGreaterThan(0);
});

it('summarizes the active plan using the snapshot servings', () => {
	const db = seededDb();
	const original = getProfile(db);
	const { attemptId } = startPlanAttempt('2026-12-21', original, { db });
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	saveProfile({ ...original, servings: 5 }, db);
	const summary = getPlanSummary('2026-12-21', { db });
	expect(summary).toEqual(
		summarizePlan(getPlanSlots('2026-12-21', { db }), original.servings)
	);
	expect(summary?.dishCount).toBe(21);
	expect(getPlanSummary('2026-12-28', { db })).toBeNull();
});

it('keeps the snapshot calorie target in the summary after profile edits', () => {
	const db = seededDb();
	const profile = {
		...getProfile(db),
		sex: 'female' as const,
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate' as const,
		goal: 'lose' as const
	};
	const { attemptId } = startPlanAttempt('2026-12-21', profile, { db });
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	expect(getPlanSummary('2026-12-21', { db })?.targetCalories).toBe(1700);
	const edited = { ...profile, weightKg: 90 };
	expect(calculateCalorieTarget(edited)?.targetCalories).toBe(2010);
	saveProfile(edited, db);
	expect(getPlanSummary('2026-12-21', { db })?.targetCalories).toBe(1700);
});

it('keeps the old summary while a regeneration is pending', () => {
	const db = seededDb();
	const profile = getProfile(db);
	const { attemptId } = startPlanAttempt('2026-12-21', profile, { db });
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	const before = getPlanSummary('2026-12-21', { db });
	startPlanAttempt('2026-12-21', profile, { db });
	expect(getPlanSummary('2026-12-21', { db })).toEqual(before);
});

it('uses the attempt snapshot even if the profile changed after enqueue', () => {
	const db = seededDb();
	const original = getProfile(db);
	const { attemptId } = startPlanAttempt('2026-12-21', original, { db });
	saveProfile({ ...original, servings: 5 }, db);
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	expect(
		db.select().from(plans).where(eq(plans.weekStart, '2026-12-21')).get()?.profileSnapshot
			?.servings
	).toBe(2);
});

it('ignores a stale attempt', () => {
	const db = seededDb();
	const first = startPlanAttempt('2026-12-21', getProfile(db), { db });
	const second = startPlanAttempt('2026-12-21', getProfile(db), { db });
	expect(runPlanAttempt('2026-12-21', first.attemptId, seedCatalog, { db })).toBe('stale');
	expect(getPlanStatus('2026-12-21', { db })?.generating).toBe(true);
	expect(runPlanAttempt('2026-12-21', second.attemptId, seedCatalog, { db })).toBe('ready');
});

it('keeps the active plan when a regeneration fails', () => {
	const db = seededDb();
	const first = startPlanAttempt('2026-12-21', getProfile(db), { db });
	runPlanAttempt('2026-12-21', first.attemptId, seedCatalog, { db });
	const slotsBefore = getPlanSlots('2026-12-21', { db });
	const impossible = {
		...getProfile(db),
		dislikedIngredientIds: seedCatalog.ingredients.map((i) => i.id)
	};
	const second = startPlanAttempt('2026-12-21', impossible, { db });
	expect(runPlanAttempt('2026-12-21', second.attemptId, seedCatalog, { db })).toBe('failed');
	expect(getPlanStatus('2026-12-21', { db })).toMatchObject({
		status: 'ready',
		active: true,
		generating: false
	});
	expect(getPlanStatus('2026-12-21', { db })?.lastError).toBeTruthy();
	expect(getPlanSlots('2026-12-21', { db })).toEqual(slotsBefore);
});

it('marks a first attempt failed when nothing is feasible', () => {
	const db = seededDb();
	const impossible = {
		...getProfile(db),
		dislikedIngredientIds: seedCatalog.ingredients.map((i) => i.id)
	};
	const { attemptId } = startPlanAttempt('2026-12-21', impossible, { db });
	expect(runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db })).toBe('failed');
	expect(getPlanStatus('2026-12-21', { db })).toMatchObject({
		status: 'failed',
		active: false,
		generating: false
	});
	expect(getPlanSlots('2026-12-21', { db })).toEqual([]);
});

it('does not leave the plan stuck when the queue is unavailable', async () => {
	const db = seededDb();
	const result = await requestPlanGeneration('2026-12-21', {
		db,
		enqueue: async () => {
			throw new Error('Redis недоступен');
		}
	});
	expect(result.ok).toBe(false);
	expect(getPlanStatus('2026-12-21', { db })).toMatchObject({
		status: 'failed',
		active: false,
		generating: false
	});
	expect(getPlanStatus('2026-12-21', { db })?.lastError).toBeTruthy();
});

it('returns a friendly error and clears pending when Redis is unreachable on a cold queue', async () => {
	const db = seededDb();
	process.env.REDIS_URL = 'redis://127.0.0.1:6399';
	const started = Date.now();
	const result = await requestPlanGeneration('2026-12-21', { db, enqueueTimeoutMs: 1500 });
	expect(result.ok).toBe(false);
	expect(Date.now() - started).toBeLessThan(3000);
	expect(getPlanStatus('2026-12-21', { db })).toMatchObject({
		status: 'failed',
		active: false,
		generating: false
	});
	expect(getPlanStatus('2026-12-21', { db })?.lastError).toBeTruthy();
}, 8000);

it('records a queue failure on an existing active plan without touching it', () => {
	const db = seededDb();
	const first = startPlanAttempt('2026-12-21', getProfile(db), { db });
	runPlanAttempt('2026-12-21', first.attemptId, seedCatalog, { db });
	const slotsBefore = getPlanSlots('2026-12-21', { db });
	const second = startPlanAttempt('2026-12-21', getProfile(db), { db });
	recordPlanAttemptFailure('2026-12-21', second.attemptId, 'Ошибка очереди', { db });
	expect(getPlanStatus('2026-12-21', { db })).toMatchObject({
		status: 'ready',
		active: true,
		generating: false,
		lastError: 'Ошибка очереди'
	});
	expect(getPlanSlots('2026-12-21', { db })).toEqual(slotsBefore);
});
