import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { createDb, migrateDb } from './db/index';
import { stockItems } from './db/schema';
import { getProfile } from './profile';

it('adds the stock table without touching pre-existing profile data', () => {
	const oldRoot = mkdtempSync(join(tmpdir(), 'ravioli-stock-migrations-'));
	try {
		const oldDir = join(oldRoot, 'drizzle');
		cpSync('drizzle', oldDir, { recursive: true });
		const journalPath = join(oldDir, 'meta', '_journal.json');
		const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
		journal.entries = journal.entries.filter((entry: { idx: number }) => entry.idx < 4);
		writeFileSync(journalPath, JSON.stringify(journal));

		const db = createDb(':memory:');
		migrateDb(db, oldDir);
		db.run(
			sql.raw(
				`insert into profile
				(id, servings, meals, diet, max_cook_time_min, allergens, liked_ingredient_ids, disliked_ingredient_ids, liked_cuisines, updated_at)
				values (1, 2, '["breakfast"]', 'none', null, '[]', '[]', '[]', '[]', 1700000000000)`
			)
		);
		migrateDb(db);

		expect(db.select().from(stockItems).all()).toEqual([]);
		expect(getProfile(db).meals).toEqual(['breakfast']);
	} finally {
		rmSync(oldRoot, { recursive: true, force: true });
	}
});
