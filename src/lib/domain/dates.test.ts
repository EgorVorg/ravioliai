import { it, expect } from 'vitest';
import { addDays, isDateOnly, mondayOf, toDateString, upcomingMonday, weekDates } from './dates';

it('validates date-only strings', () => {
	expect(isDateOnly('2026-12-16')).toBe(true);
	expect(isDateOnly('2026-13-01')).toBe(false);
	expect(isDateOnly('16.12.2026')).toBe(false);
});

it('rejects impossible calendar dates and accepts leap days', () => {
	expect(isDateOnly('2026-02-30')).toBe(false);
	expect(isDateOnly('2026-02-29')).toBe(false);
	expect(isDateOnly('2028-02-29')).toBe(true);
});

it('formats a local date', () => {
	expect(toDateString(new Date(2026, 11, 16))).toBe('2026-12-16');
});

it('computes Mondays and the upcoming Monday', () => {
	expect(mondayOf('2026-12-16')).toBe('2026-12-14');
	expect(upcomingMonday('2026-12-16')).toBe('2026-12-21');
	expect(upcomingMonday('2026-12-21')).toBe('2026-12-21');
});

it('handles Sunday when computing Mondays', () => {
	expect(mondayOf('2026-12-20')).toBe('2026-12-14');
	expect(upcomingMonday('2026-12-20')).toBe('2026-12-21');
});

it('crosses the year boundary', () => {
	expect(addDays('2026-12-28', 5)).toBe('2027-01-02');
	expect(weekDates('2026-12-28')).toEqual([
		'2026-12-28',
		'2026-12-29',
		'2026-12-30',
		'2026-12-31',
		'2027-01-01',
		'2027-01-02',
		'2027-01-03'
	]);
});
