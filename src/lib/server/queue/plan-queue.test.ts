import { it, expect } from 'vitest';
import { planJobOptions } from './plan-queue';

it('builds deduped job options with retries', () => {
	const opts = planJobOptions({ weekStart: '2026-12-21', attemptId: 'a1' });
	expect(opts.jobId).toBe('2026-12-21-a1');
	expect(opts.jobId).not.toContain(':');
	expect(opts.attempts).toBe(3);
	expect(opts.backoff).toEqual({ type: 'exponential', delay: 1000 });
});
