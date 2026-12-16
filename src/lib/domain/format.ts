import type { Unit } from './types';

function formatNumber(value: number, decimals: number): string {
	const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;
	let text = rounded.toFixed(decimals);
	if (decimals > 0) text = text.replace(/0+$/, '').replace(/\.$/, '');
	return text.replace('.', ',');
}

export function formatAmount(amount: number, unit: Unit): string {
	if (unit === 'pcs') return `${formatNumber(amount, 2)} шт.`;
	if (amount >= 1000) {
		return `${formatNumber(amount / 1000, 2)} ${unit === 'g' ? 'кг' : 'л'}`;
	}
	return `${formatNumber(amount, 0)} ${unit === 'g' ? 'г' : 'мл'}`;
}
