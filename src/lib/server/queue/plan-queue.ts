import { Queue } from 'bullmq';
import { createRedisConnection, PLAN_QUEUE_NAME } from './connection';

export interface PlanJob {
	weekStart: string;
	attemptId: string;
}

export function planJobOptions(data: PlanJob) {
	return {
		jobId: `${data.weekStart}-${data.attemptId}`,
		attempts: 3,
		backoff: { type: 'exponential' as const, delay: 1000 },
		removeOnComplete: { count: 100 },
		removeOnFail: { count: 100 }
	};
}

let queue: Queue<PlanJob> | undefined;

export function getPlanQueue(): Queue<PlanJob> {
	if (!queue) {
		queue = new Queue<PlanJob>(PLAN_QUEUE_NAME, { connection: createRedisConnection('queue') });
		// Ошибки соединения обрабатываются в requestPlanGeneration; не даём
		// EventEmitter уронить процесс необработанным событием 'error'.
		queue.on('error', () => {});
	}
	return queue;
}

export async function enqueuePlanJob(data: PlanJob): Promise<void> {
	const current = getPlanQueue();
	try {
		await current.add('generate', data, planJobOptions(data));
	} catch (error) {
		// Не держим закэшированную очередь с мёртвым соединением: следующий вызов
		// создаст новое соединение и сможет работать после возвращения Redis.
		queue = undefined;
		void current.close().catch(() => {});
		throw error;
	}
}
