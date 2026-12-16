import IORedis from 'ioredis';

export const PLAN_QUEUE_NAME = 'plan-generation';

export function createRedisConnection(kind: 'queue' | 'worker'): IORedis {
	const url = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
	if (kind === 'worker') {
		return new IORedis(url, { maxRetriesPerRequest: null });
	}
	return new IORedis(url, {
		maxRetriesPerRequest: 1,
		enableOfflineQueue: false,
		connectTimeout: 2000
	});
}
