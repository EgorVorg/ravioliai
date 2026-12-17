export interface SummarySlot {
	caloriesPerServing: number;
	cookTimeMin: number;
	cuisine: string;
}

export interface PlanSummary {
	averageCaloriesPerDay: number;
	dishCount: number;
	averageCookTimeMin: number;
	cuisineCount: number;
}

export function summarizePlan(slots: SummarySlot[], servings: number): PlanSummary {
	if (slots.length === 0) {
		return {
			averageCaloriesPerDay: 0,
			dishCount: 0,
			averageCookTimeMin: 0,
			cuisineCount: 0
		};
	}

	const totalCalories = slots.reduce(
		(sum, slot) => sum + slot.caloriesPerServing * servings,
		0
	);
	const averageCookTimeMin = Math.round(
		slots.reduce((sum, slot) => sum + slot.cookTimeMin, 0) / slots.length
	);

	return {
		averageCaloriesPerDay: Math.round(totalCalories / 7 / 10) * 10,
		dishCount: slots.length,
		averageCookTimeMin,
		cuisineCount: new Set(slots.map((slot) => slot.cuisine)).size
	};
}
