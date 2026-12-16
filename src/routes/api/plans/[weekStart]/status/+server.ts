import { json } from '@sveltejs/kit';
import { isDateOnly, mondayOf } from '$lib/domain/dates';
import { getPlanStatus } from '$lib/server/plan-service';

export const GET = ({ params }) => {
	const weekStart = params.weekStart;
	if (!isDateOnly(weekStart) || mondayOf(weekStart) !== weekStart) {
		return json({ message: 'Некорректная неделя' }, { status: 400 });
	}
	const status = getPlanStatus(weekStart);
	if (!status) return json({ message: 'План не найден' }, { status: 404 });
	return json(status);
};
