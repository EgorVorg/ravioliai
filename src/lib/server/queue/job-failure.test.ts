import { it, expect } from 'vitest';
import { isTerminalJobFailure } from './job-failure';

it('is terminal when the retry attempts are exhausted', () => {
	expect(
		isTerminalJobFailure({ attemptsMade: 3, opts: { attempts: 3 } }, new Error('boom'))
	).toBe(true);
});

it('is terminal for UnrecoverableError even when attempts remain', () => {
	const error = new Error('stalled');
	error.name = 'UnrecoverableError';
	expect(isTerminalJobFailure({ attemptsMade: 1, opts: { attempts: 3 } }, error)).toBe(true);
});

it('is not terminal for a retryable error while attempts remain', () => {
	expect(
		isTerminalJobFailure({ attemptsMade: 1, opts: { attempts: 3 } }, new Error('temporary'))
	).toBe(false);
});
