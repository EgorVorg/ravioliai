export const REVEAL_STAGGER_MS = 35;
export const REVEAL_MAX_DELAY_MS = 280;

export function revealDelay(index: number): number {
	return Math.min(Math.max(index, 0) * REVEAL_STAGGER_MS, REVEAL_MAX_DELAY_MS);
}
