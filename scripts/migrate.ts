import { getDb, migrateDb } from '../src/lib/server/db/index';

migrateDb(getDb());
console.log('Миграции применены');
