const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtc(dateOnly: string): Date {
	return new Date(`${dateOnly}T00:00:00Z`);
}

function formatUtc(date: Date): string {
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, '0');
	const day = String(date.getUTCDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export function isDateOnly(value: string): boolean {
	const match = DATE_ONLY_RE.exec(value);
	if (!match) return false;
	const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
	return formatUtc(date) === value;
}

export function toDateString(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export function addDays(dateOnly: string, days: number): string {
	const date = parseUtc(dateOnly);
	date.setTime(date.getTime() + days * MS_PER_DAY);
	return formatUtc(date);
}

export function mondayOf(dateOnly: string): string {
	const weekday = parseUtc(dateOnly).getUTCDay();
	return addDays(dateOnly, -((weekday + 6) % 7));
}

export function upcomingMonday(today: string): string {
	const weekday = parseUtc(today).getUTCDay();
	return weekday === 1 ? today : addDays(today, (8 - weekday) % 7);
}

export function weekDates(weekStart: string): string[] {
	return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}
