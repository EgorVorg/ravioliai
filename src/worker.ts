import { Worker } from 'bullmq';
import { createRedisConnection, PLAN_QUEUE_NAME } from './lib/server/queue/connection';
import type { PlanJob } from './lib/server/queue/plan-queue';
import { loadCatalog } from './lib/server/catalog';
import { recordPlanAttemptFailure, runPlanAttempt } from './lib/server/plan-service';
import { isTerminalJobFailure } from './lib/server/queue/job-failure';

const connection = createRedisConnection('worker');

const worker = new Worker<PlanJob>(
	PLAN_QUEUE_NAME,
	async (job) => {
		const catalog = loadCatalog();
		return runPlanAttempt(job.data.weekStart, job.data.attemptId, catalog);
	},
	{ connection, concurrency: 1 }
);

worker.on('error', (err) => {
	console.error('Ошибка воркера:', err);
});

worker.on('failed', (job, err) => {
	if (!job) return;
	if (isTerminalJobFailure(job, err)) {
		recordPlanAttemptFailure(job.data.weekStart, job.data.attemptId, err.message);
	}
});

console.log('Воркер запущен');

async function shutdown(): Promise<void> {
	await worker.close();
	await connection.quit();
	process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
