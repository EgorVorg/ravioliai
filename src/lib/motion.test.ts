import { expect, it } from 'vitest';
import { revealDelay } from './motion';

it('caps the stagger delay', () => {
	expect(revealDelay(0)).toBe(0);
	expect(revealDelay(1)).toBe(35);
	expect(revealDelay(20)).toBe(280);
	expect(revealDelay(-1)).toBe(0);
});
