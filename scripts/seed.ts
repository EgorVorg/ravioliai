import { getDb } from '../src/lib/server/db/index';
import { seedDatabase } from '../src/lib/server/seed';

seedDatabase(getDb());
console.log('Каталог рецептов загружен');
