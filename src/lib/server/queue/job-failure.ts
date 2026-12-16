export interface FailureJobLike {
	attemptsMade: number;
	opts: { attempts?: number };
}

export function isTerminalJobFailure(job: FailureJobLike, error: { name?: string }): boolean {
	// BullMQ marks permanently stalled jobs as UnrecoverableError without exhausting
	// `attempts`, so attemptsMade alone is not enough to know the job is finished.
	if (error.name === 'UnrecoverableError') return true;
	const attempts = job.opts.attempts ?? 1;
	return job.attemptsMade >= attempts;
}
