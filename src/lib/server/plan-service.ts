import { randomInt, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type {
	Meal,
	PlanStatus,
	ProfileSnapshot,
	ShoppingItem
} from '../domain/types';
import { MEALS } from '../domain/types';
import { isDateOnly, mondayOf } from '../domain/dates';
import { generatePlan } from './domain/planner';
import { computeShoppingList } from './domain/shopping';
import { summarizePlan, type PlanSummary } from './domain/summary';
import { loadCatalog } from './catalog';
import type { Db } from './db/index';
import { getDb } from './db/index';
import { planSlots, plans, recipes as recipesTable } from './db/schema';
import { getProfile } from './profile';
import { enqueuePlanJob, type PlanJob } from './queue/plan-queue';

export type PlanAttemptOutcome = 'ready' | 'failed' | 'stale';

export interface PlanServiceDeps {
	db?: Db;
	now?: Date;
}

export interface PlanStatusView {
	status: PlanStatus;
	active: boolean;
	generating: boolean;
	lastError: string | null;
}

export interface PlanSlotView {
	dayIndex: number;
	meal: Meal;
	recipeId: string;
	title: string;
	cookTimeMin: number;
	servings: number;
	caloriesPerServing: number;
	cuisine: string;
}

function isValidWeekStart(weekStart: string): boolean {
	return isDateOnly(weekStart) && mondayOf(weekStart) === weekStart;
}

function resolveDb(deps: PlanServiceDeps): Db {
	return deps.db ?? getDb();
}

function resolveNow(deps: PlanServiceDeps): Date {
	return deps.now ?? new Date();
}

function failPending(
	db: Db,
	weekStart: string,
	attemptId: string,
	error: string,
	now: Date
): 'failed' | 'stale' {
	const plan = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (!plan || plan.pendingAttemptId !== attemptId) return 'stale';
	const hasActive = plan.readyAt !== null;
	db.update(plans)
		.set({
			status: hasActive ? 'ready' : 'failed',
			lastError: error,
			pendingAttemptId: null,
			pendingSeed: null,
			pendingSnapshot: null,
			pendingRequestedAt: null,
			updatedAt: now
		})
		.where(eq(plans.weekStart, weekStart))
		.run();
	return 'failed';
}

export function startPlanAttempt(
	weekStart: string,
	profile: ProfileSnapshot,
	deps: PlanServiceDeps = {}
): { attemptId: string; seed: number } {
	if (!isValidWeekStart(weekStart)) {
		throw new Error('weekStart должен быть понедельником в формате YYYY-MM-DD');
	}
	const db = resolveDb(deps);
	const now = resolveNow(deps);
	const attemptId = randomUUID();
	const seed = randomInt(1, 2 ** 31);
	const pending = {
		status: 'queued' as const,
		pendingAttemptId: attemptId,
		pendingSeed: seed,
		pendingSnapshot: structuredClone(profile),
		pendingRequestedAt: now,
		lastError: null,
		updatedAt: now
	};

	const existing = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (existing) {
		db.update(plans).set(pending).where(eq(plans.weekStart, weekStart)).run();
	} else {
		db.insert(plans)
			.values({
				weekStart,
				...pending,
				createdAt: now
			})
			.run();
	}
	return { attemptId, seed };
}

export function runPlanAttempt(
	weekStart: string,
	attemptId: string,
	catalog: Parameters<typeof generatePlan>[0],
	deps: PlanServiceDeps = {}
): PlanAttemptOutcome {
	const db = resolveDb(deps);
	const now = resolveNow(deps);
	const plan = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (!plan || plan.pendingAttemptId !== attemptId) return 'stale';

	const snapshot = plan.pendingSnapshot;
	const seed = plan.pendingSeed;
	if (!snapshot || seed === null) {
		return failPending(db, weekStart, attemptId, 'Некорректные данные попытки генерации', now);
	}

	db.update(plans)
		.set({ status: 'generating', updatedAt: now })
		.where(eq(plans.weekStart, weekStart))
		.run();

	const result = generatePlan(catalog, snapshot, seed);
	if (!result.ok) {
		return failPending(db, weekStart, attemptId, result.error, now);
	}

	let applied = false;
	db.transaction((tx) => {
		const current = tx.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
		if (!current || current.pendingAttemptId !== attemptId) return;

		tx.delete(planSlots).where(eq(planSlots.planId, weekStart)).run();
		if (result.slots.length > 0) {
			tx.insert(planSlots)
				.values(
					result.slots.map((slot) => ({
						planId: weekStart,
						dayIndex: slot.dayIndex,
						meal: slot.meal,
						recipeId: slot.recipeId
					}))
				)
				.run();
		}
		tx.update(plans)
			.set({
				status: 'ready',
				seed,
				profileSnapshot: snapshot,
				readyAt: now,
				pendingAttemptId: null,
				pendingSeed: null,
				pendingSnapshot: null,
				pendingRequestedAt: null,
				lastError: null,
				updatedAt: now
			})
			.where(eq(plans.weekStart, weekStart))
			.run();
		applied = true;
	});

	return applied ? 'ready' : 'stale';
}

export function recordPlanAttemptFailure(
	weekStart: string,
	attemptId: string,
	error: string,
	deps: PlanServiceDeps = {}
): void {
	const db = resolveDb(deps);
	failPending(db, weekStart, attemptId, error, resolveNow(deps));
}

export async function requestPlanGeneration(
	weekStart: string,
	deps: PlanServiceDeps & {
		enqueue?: (job: PlanJob) => Promise<void>;
		enqueueTimeoutMs?: number;
	} = {}
): Promise<{ ok: true; attemptId: string } | { ok: false; error: string }> {
	if (!isValidWeekStart(weekStart)) {
		return { ok: false, error: 'Некорректная неделя' };
	}
	const db = resolveDb(deps);
	const now = resolveNow(deps);
	const profile = getProfile(db);
	const { attemptId } = startPlanAttempt(weekStart, profile, { db, now });
	const enqueue = deps.enqueue ?? enqueuePlanJob;
	const timeoutMs = deps.enqueueTimeoutMs ?? 5000;
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			enqueue({ weekStart, attemptId }),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error('Время ожидания очереди истекло')), timeoutMs);
			})
		]);
	} catch {
		const message = 'Не удалось поставить задачу в очередь. Проверьте, что Redis запущен.';
		recordPlanAttemptFailure(weekStart, attemptId, message, { db, now });
		return { ok: false, error: message };
	} finally {
		if (timer) clearTimeout(timer);
	}
	return { ok: true, attemptId };
}

export function getPlanStatus(
	weekStart: string,
	deps: { db?: Db } = {}
): PlanStatusView | null {
	const db = deps.db ?? getDb();
	const plan = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (!plan) return null;
	return {
		status: plan.status,
		active: plan.readyAt !== null,
		generating: plan.pendingAttemptId !== null,
		lastError: plan.lastError
	};
}

export function getPlanSlots(weekStart: string, deps: { db?: Db } = {}): PlanSlotView[] {
	const db = deps.db ?? getDb();
	const rows = db
		.select({
			dayIndex: planSlots.dayIndex,
			meal: planSlots.meal,
			recipeId: planSlots.recipeId,
			title: recipesTable.title,
			cookTimeMin: recipesTable.cookTimeMin,
			servings: recipesTable.servings,
			caloriesPerServing: recipesTable.caloriesPerServing,
			cuisine: recipesTable.cuisine
		})
		.from(planSlots)
		.innerJoin(recipesTable, eq(planSlots.recipeId, recipesTable.id))
		.where(eq(planSlots.planId, weekStart))
		.all();
	return rows.sort(
		(a, b) => a.dayIndex - b.dayIndex || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal)
	);
}

export function getPlanSummary(
	weekStart: string,
	deps: { db?: Db } = {}
): PlanSummary | null {
	const db = deps.db ?? getDb();
	const plan = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (!plan || plan.readyAt === null || !plan.profileSnapshot) return null;
	return summarizePlan(getPlanSlots(weekStart, deps), plan.profileSnapshot.servings);
}

export function getShoppingList(
	weekStart: string,
	deps: { db?: Db } = {}
): ShoppingItem[] | null {
	const db = deps.db ?? getDb();
	const plan = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (!plan || plan.readyAt === null || !plan.profileSnapshot) return null;
	return computeShoppingList(getPlanSlots(weekStart, deps), loadCatalog(db), plan.profileSnapshot);
}
