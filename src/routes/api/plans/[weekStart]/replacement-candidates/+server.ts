import { json } from '@sveltejs/kit';
import { MEALS, type Meal } from '$lib/domain/types';
import { getReplacementCandidates } from '$lib/server/plan-replacement';

export const GET = ({ params, url }) => {
	const weekStart = params.weekStart;
	const dayIndexRaw = url.searchParams.get('dayIndex') ?? '';
	const dayIndex = Number(dayIndexRaw);
	const meal = url.searchParams.get('meal') ?? '';

	if (
		!/^\d+$/.test(dayIndexRaw) ||
		!Number.isInteger(dayIndex) ||
		dayIndex < 0 ||
		dayIndex > 6 ||
		!MEALS.includes(meal as Meal)
	) {
		return json({ error: 'Некорректные параметры' }, { status: 400 });
	}

	const result = getReplacementCandidates(weekStart, dayIndex, meal as Meal);
	if (!result.ok) return json({ error: result.error }, { status: 409 });
	return json({ candidates: result.candidates });
};
