import { fail, redirect } from '@sveltejs/kit';
import { isDateOnly, mondayOf, toDateString, upcomingMonday, weekDates } from '$lib/domain/dates';
import { MEALS, type Meal } from '$lib/domain/types';
import { loadCatalog } from '$lib/server/catalog';
import { getProfile } from '$lib/server/profile';
import { replacePlanSlot } from '$lib/server/plan-replacement';
import { listStores } from '$lib/server/store-service';
import {
	getPlanSlots,
	getPlanStatus,
	getPlanSummary,
	getShoppingList,
	requestPlanGeneration
} from '$lib/server/plan-service';

export const load = ({ url }) => {
	const weekParam = url.searchParams.get('week');
	const weekStart =
		weekParam && isDateOnly(weekParam) && mondayOf(weekParam) === weekParam
			? weekParam
			: upcomingMonday(toDateString(new Date()));
	const catalog = loadCatalog();
	return {
		weekStart,
		weekDates: weekDates(weekStart),
		plan: getPlanStatus(weekStart),
		slots: getPlanSlots(weekStart),
		shopping: getShoppingList(weekStart),
		summary: getPlanSummary(weekStart),
		stores: listStores(),
		ingredients: catalog.ingredients,
		profile: getProfile()
	};
};

export const actions = {
	generate: async ({ request }) => {
		const form = await request.formData();
		const weekStart = String(form.get('weekStart') ?? '');
		if (!isDateOnly(weekStart) || mondayOf(weekStart) !== weekStart) {
			return fail(400, { message: 'Некорректная неделя' });
		}
		if (loadCatalog().recipes.length === 0) {
			return fail(400, { message: 'База рецептов пуста. Запустите: npm run db:seed' });
		}
		const result = await requestPlanGeneration(weekStart);
		if (!result.ok) return fail(503, { message: result.error });
		redirect(303, `/?week=${weekStart}`);
	},
	replace: async ({ request }) => {
		const form = await request.formData();
		const weekStart = String(form.get('weekStart') ?? '');
		const dayIndexRaw = String(form.get('dayIndex') ?? '');
		const dayIndex = Number(dayIndexRaw);
		const meal = String(form.get('meal') ?? '');
		const recipeId = String(form.get('recipeId') ?? '');

		if (!isDateOnly(weekStart) || mondayOf(weekStart) !== weekStart) {
			return fail(400, { replaceError: 'Некорректная неделя' });
		}
		if (
			!/^\d+$/.test(dayIndexRaw) ||
			!Number.isInteger(dayIndex) ||
			dayIndex < 0 ||
			dayIndex > 6 ||
			!MEALS.includes(meal as Meal) ||
			recipeId.length === 0
		) {
			return fail(400, { replaceError: 'Некорректные параметры замены' });
		}

		const result = replacePlanSlot(weekStart, dayIndex, meal as Meal, recipeId);
		if (!result.ok) return fail(400, { replaceError: result.error });
		return { replaced: true as const };
	}
};
