import IORedis from 'ioredis';

export const PLAN_QUEUE_NAME = 'plan-generation';

export function createRedisConnection(kind: 'queue' | 'worker'): IORedis {
	const url = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
	const connection =
		kind === 'worker'
			? new IORedis(url, { maxRetriesPerRequest: null })
			: new IORedis(url, {
					maxRetriesPerRequest: 1,
					enableOfflineQueue: false,
					connectTimeout: 2000,
					// Producers fail fast when Redis is down instead of awaiting a forever-reconnecting client.
					retryStrategy: (times) => (times >= 3 ? null : 100)
				});
	// BullMQ обрабатывает ошибки соединения сам; этот слушатель лишь не даёт
	// ioredis печатать стектрейсы при недоступном Redis.
	connection.on('error', () => {});
	return connection;
}
