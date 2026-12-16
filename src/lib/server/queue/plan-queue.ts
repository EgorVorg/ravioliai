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
	}
	return queue;
}

export async function enqueuePlanJob(data: PlanJob): Promise<void> {
	await getPlanQueue().add('generate', data, planJobOptions(data));
}
