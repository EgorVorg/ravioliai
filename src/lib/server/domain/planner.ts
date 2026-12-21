import { calculateCalorieTarget, calorieTolerance } from '../../domain/calorie-target';
import { MEAL_LABELS } from '../../domain/labels';
import type {
	Catalog,
	Diet,
	Ingredient,
	IngredientCategory,
	Meal,
	PlanResult,
	PlanSlot,
	ProfileSnapshot,
	Recipe
} from '../../domain/types';
import { MEALS } from '../../domain/types';

const PLANNING_DAYS = 7;

const DIET_FORBIDDEN: Record<Diet, IngredientCategory[]> = {
	none: [],
	vegetarian: ['meat', 'fish', 'seafood'],
	vegan: ['meat', 'fish', 'seafood', 'dairy', 'eggs', 'honey']
};

const PROTEIN_CATEGORIES = new Set<IngredientCategory>([
	'meat',
	'fish',
	'seafood',
	'legumes',
	'eggs',
	'dairy'
]);

export function recipeMatchesProfile(
	recipe: Recipe,
	ingredientsById: ReadonlyMap<string, Ingredient>,
	profile: ProfileSnapshot
): boolean {
	if (profile.maxCookTimeMin !== null && recipe.cookTimeMin > profile.maxCookTimeMin) return false;

	const allergens = new Set(profile.allergens);
	const disliked = new Set(profile.dislikedIngredientIds);
	const forbidden = new Set(DIET_FORBIDDEN[profile.diet]);

	for (const line of recipe.ingredients) {
		const ingredient = ingredientsById.get(line.ingredientId);
		if (!ingredient) return false;
		if (ingredient.allergens.some((a) => allergens.has(a))) return false;
		if (disliked.has(ingredient.id)) return false;
		if (forbidden.has(ingredient.category)) return false;
	}
	return true;
}

export function recipeIsAllowed(
	recipe: Recipe,
	ingredientsById: ReadonlyMap<string, Ingredient>,
	profile: ProfileSnapshot,
	meal: Meal
): boolean {
	if (!recipe.mealTypes.includes(meal)) return false;
	return recipeMatchesProfile(recipe, ingredientsById, profile);
}

export function recipePreferenceScore(recipe: Recipe, profile: ProfileSnapshot): number {
	const likedIngredients = new Set(profile.likedIngredientIds);
	let score = 0;
	for (const line of recipe.ingredients) {
		if (likedIngredients.has(line.ingredientId)) score += 1;
	}
	if (profile.likedCuisines.includes(recipe.cuisine)) score += 2;
	return score;
}

interface FlowEdge {
	to: number;
	rev: number;
	cap: number;
}

function addEdge(graph: FlowEdge[][], from: number, to: number, cap: number): FlowEdge {
	const forward: FlowEdge = { to, rev: graph[to].length, cap };
	const backward: FlowEdge = { to: from, rev: graph[from].length, cap: 0 };
	graph[from].push(forward);
	graph[to].push(backward);
	return forward;
}

interface MealRecipeEdge {
	recipeId: string;
	edge: FlowEdge;
}

function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function shuffle<T>(items: T[], rng: () => number): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}

function swapWithin(
	base: Map<Meal, string[]>,
	meal: Meal,
	i: number,
	j: number
): Map<Meal, string[]> {
	const next = new Map(base);
	const copy = [...base.get(meal)!];
	[copy[i], copy[j]] = [copy[j], copy[i]];
	next.set(meal, copy);
	return next;
}

function swapAcross(
	base: Map<Meal, string[]>,
	mealA: Meal,
	i: number,
	mealB: Meal,
	j: number
): Map<Meal, string[]> {
	const next = new Map(base);
	const a = [...base.get(mealA)!];
	const b = [...base.get(mealB)!];
	a[i] = base.get(mealB)![j];
	b[j] = base.get(mealA)![i];
	next.set(mealA, a);
	next.set(mealB, b);
	return next;
}

function replaceAt(
	base: Map<Meal, string[]>,
	meal: Meal,
	day: number,
	recipeId: string
): Map<Meal, string[]> {
	const next = new Map(base);
	const copy = [...base.get(meal)!];
	copy[day] = recipeId;
	next.set(meal, copy);
	return next;
}

export function generatePlan(
	catalog: Catalog,
	profile: ProfileSnapshot,
	seed: number
): PlanResult {
	const ingredientsById = new Map(catalog.ingredients.map((i) => [i.id, i]));
	const recipeById = new Map(catalog.recipes.map((r) => [r.id, r]));
	const caloriesById = new Map(catalog.recipes.map((r) => [r.id, r.caloriesPerServing]));
	const targetCalories = calculateCalorieTarget(profile)?.targetCalories ?? null;
	const targetTolerance = targetCalories === null ? 0 : calorieTolerance(targetCalories);
	const planMeals = [...new Set(profile.meals)];

	const eligible = new Map<Meal, Recipe[]>();
	for (const meal of planMeals) {
		eligible.set(
			meal,
			catalog.recipes.filter((recipe) => recipeIsAllowed(recipe, ingredientsById, profile, meal))
		);
	}

	// Feasibility: each meal needs 7 recipes, each recipe can be used once per week.
	const mealCount = planMeals.length;
	const recipeCount = catalog.recipes.length;
	const source = 0;
	const mealOffset = 1;
	const recipeOffset = 1 + mealCount;
	const sink = recipeOffset + recipeCount;
	const graph: FlowEdge[][] = Array.from({ length: sink + 1 }, () => []);
	const sourceEdges: FlowEdge[] = [];
	const mealRecipeEdges: MealRecipeEdge[][] = [];

	for (let mi = 0; mi < mealCount; mi++) {
		const meal = planMeals[mi];
		sourceEdges.push(addEdge(graph, source, mealOffset + mi, PLANNING_DAYS));
		const allowedIds = new Set(eligible.get(meal)!.map((r) => r.id));
		const edges: MealRecipeEdge[] = [];
		for (let ri = 0; ri < recipeCount; ri++) {
			const recipeId = catalog.recipes[ri].id;
			if (allowedIds.has(recipeId)) {
				edges.push({
					recipeId,
					edge: addEdge(graph, mealOffset + mi, recipeOffset + ri, 1)
				});
			}
		}
		mealRecipeEdges.push(edges);
	}
	for (let ri = 0; ri < recipeCount; ri++) {
		addEdge(graph, recipeOffset + ri, sink, 1);
	}

	let flow = 0;
	for (;;) {
		const prev: Array<{ from: number; index: number } | undefined> = new Array(
			sink + 1
		).fill(undefined);
		const seen = new Array<boolean>(sink + 1).fill(false);
		const queue: number[] = [source];
		seen[source] = true;
		for (let head = 0; head < queue.length && !seen[sink]; head++) {
			const node = queue[head];
			for (let ei = 0; ei < graph[node].length; ei++) {
				const edge = graph[node][ei];
				if (edge.cap > 0 && !seen[edge.to]) {
					seen[edge.to] = true;
					prev[edge.to] = { from: node, index: ei };
					queue.push(edge.to);
				}
			}
		}
		if (!seen[sink]) break;
		let node = sink;
		while (node !== source) {
			const p = prev[node]!;
			const edge = graph[p.from][p.index];
			edge.cap -= 1;
			graph[edge.to][edge.rev].cap += 1;
			node = p.from;
		}
		flow += 1;
	}

	const required = PLANNING_DAYS * mealCount;
	if (flow < required) {
		const missing = planMeals.filter((_, mi) => sourceEdges[mi].cap > 0);
		return {
			ok: false,
			missing,
			error: `Недостаточно рецептов для приёмов пищи: ${missing
				.map((m) => MEAL_LABELS[m])
				.join(', ')}`
		};
	}

	const rng = mulberry32(seed);
	const assigned = new Map<Meal, string[]>();
	for (let mi = 0; mi < mealCount; mi++) {
		const meal = planMeals[mi];
		assigned.set(
			meal,
			mealRecipeEdges[mi].filter((e) => e.edge.cap === 0).map((e) => e.recipeId)
		);
	}

	// Soft optimization: preferences + seeded jitter + variety penalties.
	const scoreById = new Map<string, number>();
	for (const recipe of catalog.recipes) {
		scoreById.set(recipe.id, recipePreferenceScore(recipe, profile) + rng() * 0.5);
	}

	const cuisineById = new Map(catalog.recipes.map((r) => [r.id, r.cuisine]));
	const proteinById = new Map<string, string | null>();
	for (const recipe of catalog.recipes) {
		let mainProtein: string | null = null;
		let maxAmount = -1;
		for (const line of recipe.ingredients) {
			const ingredient = ingredientsById.get(line.ingredientId);
			if (!ingredient || !PROTEIN_CATEGORIES.has(ingredient.category)) continue;
			const amount = line.amount ?? 0;
			if (amount > maxAmount) {
				maxAmount = amount;
				mainProtein = ingredient.id;
			}
		}
		proteinById.set(recipe.id, mainProtein);
	}

	const planMealSet = new Set(planMeals);
	const eligibleIds = new Map<Meal, Set<string>>();
	const eligibleList = new Map<Meal, Recipe[]>();
	for (const meal of planMeals) {
		eligibleIds.set(meal, new Set(eligible.get(meal)!.map((r) => r.id)));
		eligibleList.set(meal, eligible.get(meal)!);
	}

	const objective = (grid: Map<Meal, string[]>): number => {
		let value = 0;
		const proteinCounts = new Map<string, number>();
		for (const meal of planMeals) {
			const row = grid.get(meal)!;
			for (let day = 0; day < PLANNING_DAYS; day++) {
				const recipeId = row[day];
				value += scoreById.get(recipeId) ?? 0;
				if (day > 0 && cuisineById.get(row[day - 1]) === cuisineById.get(recipeId)) {
					value -= 2;
				}
				const protein = proteinById.get(recipeId);
				if (protein) proteinCounts.set(protein, (proteinCounts.get(protein) ?? 0) + 1);
			}
		}
		for (const count of proteinCounts.values()) {
			if (count > 3) value -= count - 3;
		}
		if (targetCalories !== null) {
			for (let day = 0; day < PLANNING_DAYS; day++) {
				let dayCalories = 0;
				for (const meal of planMeals) {
					const recipeId = grid.get(meal)![day];
					dayCalories += (caloriesById.get(recipeId) ?? 0) * profile.servings;
				}
				const excess = Math.abs(dayCalories - targetCalories) - targetTolerance;
				if (excess > 0) value -= 3 * (excess / 100) ** 2;
			}
		}
		return value;
	};

	let grid = new Map<Meal, string[]>();
	for (const meal of planMeals) {
		grid.set(meal, shuffle(assigned.get(meal)!, rng));
	}
	let currentValue = objective(grid);

	for (let iteration = 0; iteration < 100; iteration++) {
		const best: { grid: Map<Meal, string[]> | null; value: number } = {
			grid: null,
			value: currentValue
		};
		const consider = (candidate: Map<Meal, string[]>) => {
			const value = objective(candidate);
			if (value > best.value + 1e-9) {
				best.value = value;
				best.grid = candidate;
			}
		};

		// Swap days within one meal.
		for (const meal of planMeals) {
			for (let i = 0; i < PLANNING_DAYS; i++) {
				for (let j = i + 1; j < PLANNING_DAYS; j++) {
					consider(swapWithin(grid, meal, i, j));
				}
			}
		}

		// Swap recipes between two meals (only when both fit the other meal).
		for (let ai = 0; ai < planMeals.length; ai++) {
			for (let bi = ai + 1; bi < planMeals.length; bi++) {
				const mealA = planMeals[ai];
				const mealB = planMeals[bi];
				for (let dA = 0; dA < PLANNING_DAYS; dA++) {
					for (let dB = 0; dB < PLANNING_DAYS; dB++) {
						const recipeA = grid.get(mealA)![dA];
						const recipeB = grid.get(mealB)![dB];
						if (
							eligibleIds.get(mealA)!.has(recipeB) &&
							eligibleIds.get(mealB)!.has(recipeA)
						) {
							consider(swapAcross(grid, mealA, dA, mealB, dB));
						}
					}
				}
			}
		}

		// Replace a recipe with an unused recipe allowed for the meal.
		const used = new Set<string>();
		for (const meal of planMeals) {
			for (const recipeId of grid.get(meal)!) used.add(recipeId);
		}
		for (const meal of planMeals) {
			const unused = eligibleList.get(meal)!.filter((r) => !used.has(r.id));
			if (unused.length === 0) continue;
			for (let day = 0; day < PLANNING_DAYS; day++) {
				for (const recipe of unused) {
					consider(replaceAt(grid, meal, day, recipe.id));
				}
			}
		}

		if (!best.grid) break;
		grid = best.grid;
		currentValue = best.value;
	}

	const slots: PlanSlot[] = [];
	for (let day = 0; day < PLANNING_DAYS; day++) {
		for (const meal of MEALS) {
			if (!planMealSet.has(meal)) continue;
			slots.push({ dayIndex: day, meal, recipeId: grid.get(meal)![day] });
		}
	}

	// Guards against malformed inputs slipping into the plan.
	for (const slot of slots) {
		const recipe = recipeById.get(slot.recipeId);
		if (!recipe || !recipeIsAllowed(recipe, ingredientsById, profile, slot.meal)) {
			return {
				ok: false,
				missing: planMeals,
				error: 'Не удалось собрать корректное меню: проверьте каталог рецептов.'
			};
		}
	}

	return { ok: true, slots };
}
