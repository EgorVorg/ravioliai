import { fail, redirect } from '@sveltejs/kit';
import { isDateOnly, mondayOf, toDateString, upcomingMonday, weekDates } from '$lib/domain/dates';
import { loadCatalog } from '$lib/server/catalog';
import {
	getPlanSlots,
	getPlanStatus,
	getShoppingList,
	requestPlanGeneration
} from '$lib/server/plan-service';

export const load = ({ url }) => {
	const weekParam = url.searchParams.get('week');
	const weekStart =
		weekParam && isDateOnly(weekParam) && mondayOf(weekParam) === weekParam
			? weekParam
			: upcomingMonday(toDateString(new Date()));
	return {
		weekStart,
		weekDates: weekDates(weekStart),
		plan: getPlanStatus(weekStart),
		slots: getPlanSlots(weekStart),
		shopping: getShoppingList(weekStart)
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
	}
};
