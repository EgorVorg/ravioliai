import type { Ingredient, IngredientCategory, Unit } from '../../domain/types';

type IngredientOptions = Partial<
	Pick<Ingredient, 'allergens' | 'synonyms' | 'substitutes' | 'pantry'>
>;

function ingredient(
	id: string,
	name: string,
	category: IngredientCategory,
	defaultUnit: Unit,
	options: IngredientOptions = {}
): Ingredient {
	return {
		id,
		name,
		category,
		defaultUnit,
		allergens: [],
		synonyms: [],
		substitutes: [],
		pantry: false,
		...options
	};
}

/**
 * Базовый состав для рецептов и списков покупок.
 *
 * Единицы по умолчанию: сыпучие и большинство овощей — `g`, жидкости — `ml`,
 * штучные продукты (яйца, лук? нет — лук в граммах, фрукты, чеснок) — `pcs`.
 * Аллергены проставлены по составу самого ингредиента; следы и перекрёстное
 * загрязнение не моделируются. `pantry: true` только у соли, чёрного перца,
 * воды и растительного масла — остальное покупается.
 */
export const seedIngredients: Ingredient[] = [
	// Овощи
	ingredient('potato', 'Картофель', 'vegetables', 'g', { synonyms: ['картошка'] }),
	ingredient('sweet_potato', 'Батат', 'vegetables', 'g', {
		synonyms: ['сладкий картофель'],
		substitutes: ['potato']
	}),
	ingredient('carrot', 'Морковь', 'vegetables', 'g', { synonyms: ['морковка'] }),
	ingredient('onion', 'Репчатый лук', 'vegetables', 'g', {
		synonyms: ['лук', 'лук репчатый'],
		substitutes: ['red_onion']
	}),
	ingredient('red_onion', 'Красный лук', 'vegetables', 'g', {
		synonyms: ['лук красный'],
		substitutes: ['onion']
	}),
	ingredient('green_onion', 'Зелёный лук', 'vegetables', 'g', {
		synonyms: ['лук зелёный', 'перья лука']
	}),
	ingredient('leek', 'Лук-порей', 'vegetables', 'g', {
		synonyms: ['порей'],
		substitutes: ['onion']
	}),
	ingredient('garlic', 'Чеснок', 'vegetables', 'pcs', {
		synonyms: ['зубчик чеснока', 'чеснок свежий']
	}),
	ingredient('tomato', 'Помидор', 'vegetables', 'g', {
		synonyms: ['томат'],
		substitutes: ['cherry_tomato', 'canned_tomatoes']
	}),
	ingredient('cherry_tomato', 'Помидоры черри', 'vegetables', 'g', {
		synonyms: ['черри', 'томаты черри'],
		substitutes: ['tomato']
	}),
	ingredient('canned_tomatoes', 'Томаты консервированные', 'vegetables', 'g', {
		synonyms: ['томаты в собственном соку', 'консервированные помидоры'],
		substitutes: ['tomato']
	}),
	ingredient('cucumber', 'Огурец', 'vegetables', 'g', { synonyms: ['огурцы свежие'] }),
	ingredient('pickled_cucumbers', 'Огурцы солёные', 'vegetables', 'g', {
		synonyms: ['солёные огурцы', 'маринованные огурцы'],
		substitutes: ['cucumber']
	}),
	ingredient('bell_pepper', 'Болгарский перец', 'vegetables', 'g', {
		synonyms: ['сладкий перец', 'перец болгарский']
	}),
	ingredient('zucchini', 'Кабачок', 'vegetables', 'g', {
		synonyms: ['цукини'],
		substitutes: ['eggplant']
	}),
	ingredient('eggplant', 'Баклажан', 'vegetables', 'g', {
		synonyms: ['синенькие'],
		substitutes: ['zucchini']
	}),
	ingredient('cabbage', 'Белокочанная капуста', 'vegetables', 'g', {
		synonyms: ['капуста', 'капуста белокочанная']
	}),
	ingredient('sauerkraut', 'Квашеная капуста', 'vegetables', 'g', {
		synonyms: ['кислая капуста'],
		substitutes: ['cabbage']
	}),
	ingredient('broccoli', 'Брокколи', 'vegetables', 'g', {
		synonyms: ['капуста брокколи'],
		substitutes: ['cauliflower']
	}),
	ingredient('cauliflower', 'Цветная капуста', 'vegetables', 'g', {
		synonyms: ['капуста цветная'],
		substitutes: ['broccoli']
	}),
	ingredient('beetroot', 'Свёкла', 'vegetables', 'g', { synonyms: ['свекла', 'буряк'] }),
	ingredient('pumpkin', 'Тыква', 'vegetables', 'g', { synonyms: ['тыква сладкая'] }),
	ingredient('spinach', 'Шпинат', 'vegetables', 'g', {
		synonyms: ['шпинат свежий'],
		substitutes: ['arugula', 'lettuce']
	}),
	ingredient('lettuce', 'Салат листовой', 'vegetables', 'g', {
		synonyms: ['листья салата', 'салат'],
		substitutes: ['arugula', 'spinach']
	}),
	ingredient('arugula', 'Руккола', 'vegetables', 'g', {
		synonyms: ['рукола', 'салат руккола'],
		substitutes: ['lettuce']
	}),
	ingredient('green_peas', 'Зелёный горошек', 'vegetables', 'g', {
		synonyms: ['горошек зелёный', 'свежий горошек']
	}),
	ingredient('green_beans', 'Стручковая фасоль', 'vegetables', 'g', {
		synonyms: ['фасоль стручковая', 'зелёная фасоль']
	}),
	ingredient('canned_corn', 'Кукуруза консервированная', 'vegetables', 'g', {
		synonyms: ['кукуруза', 'сладкая кукуруза']
	}),
	ingredient('mushrooms', 'Шампиньоны', 'vegetables', 'g', {
		synonyms: ['грибы', 'шампиньон']
	}),
	ingredient('dill', 'Укроп', 'vegetables', 'g', {
		synonyms: ['зелень укропа', 'свежий укроп'],
		substitutes: ['parsley']
	}),
	ingredient('parsley', 'Петрушка', 'vegetables', 'g', {
		synonyms: ['зелень петрушки', 'свежая петрушка'],
		substitutes: ['dill']
	}),
	ingredient('basil', 'Базилик', 'vegetables', 'g', {
		synonyms: ['свежий базилик', 'базилик зелёный']
	}),
	ingredient('celery', 'Сельдерей', 'vegetables', 'g', {
		allergens: ['celery'],
		synonyms: ['стебель сельдерея', 'сельдерей черешковый']
	}),
	ingredient('ginger', 'Имбирь', 'vegetables', 'g', {
		synonyms: ['корень имбиря', 'имбирь свежий']
	}),
	ingredient('radish', 'Редис', 'vegetables', 'g', { synonyms: ['редиска'] }),

	// Фрукты и ягоды
	ingredient('apple', 'Яблоко', 'fruits', 'pcs', {
		synonyms: ['яблоки', 'яблоко свежее'],
		substitutes: ['pear']
	}),
	ingredient('pear', 'Груша', 'fruits', 'pcs', {
		synonyms: ['груши'],
		substitutes: ['apple']
	}),
	ingredient('banana', 'Банан', 'fruits', 'pcs', { synonyms: ['бананы'] }),
	ingredient('orange', 'Апельсин', 'fruits', 'pcs', { synonyms: ['апельсины'] }),
	ingredient('lemon', 'Лимон', 'fruits', 'pcs', { synonyms: ['лимоны'] }),
	ingredient('lime', 'Лайм', 'fruits', 'pcs', {
		synonyms: ['лайм свежий'],
		substitutes: ['lemon']
	}),
	ingredient('avocado', 'Авокадо', 'fruits', 'pcs', { synonyms: ['аллигаторова груша'] }),
	ingredient('strawberry', 'Клубника', 'fruits', 'g', {
		synonyms: ['клубника свежая', 'свежая клубника'],
		substitutes: ['raspberry']
	}),
	ingredient('raspberry', 'Малина', 'fruits', 'g', {
		synonyms: ['малина свежая', 'свежая малина'],
		substitutes: ['strawberry']
	}),
	ingredient('blueberry', 'Черника', 'fruits', 'g', {
		synonyms: ['черника свежая', 'свежая черника']
	}),
	ingredient('blackcurrant', 'Смородина чёрная', 'fruits', 'g', {
		synonyms: ['смородина', 'чёрная смородина'],
		substitutes: ['cranberry']
	}),
	ingredient('cranberry', 'Клюква', 'fruits', 'g', {
		synonyms: ['клюква свежая'],
		substitutes: ['blackcurrant']
	}),
	ingredient('raisins', 'Изюм', 'fruits', 'g', {
		synonyms: ['изюм без косточек', 'сушёный виноград'],
		substitutes: ['dried_apricots', 'prunes']
	}),
	ingredient('dried_apricots', 'Курага', 'fruits', 'g', {
		allergens: ['sulphites'],
		synonyms: ['сушёные абрикосы'],
		substitutes: ['raisins', 'prunes']
	}),
	ingredient('prunes', 'Чернослив', 'fruits', 'g', {
		synonyms: ['сушёная слива'],
		substitutes: ['dried_apricots', 'raisins']
	}),
	ingredient('dates', 'Финики', 'fruits', 'g', {
		synonyms: ['финики сушёные'],
		substitutes: ['dried_apricots']
	}),

	// Мясо и птица
	ingredient('chicken', 'Курица', 'meat', 'g', {
		synonyms: ['тушка курицы', 'курица целиком'],
		substitutes: ['turkey_fillet']
	}),
	ingredient('chicken_breast', 'Куриная грудка', 'meat', 'g', {
		synonyms: ['куриное филе', 'филе грудки', 'грудка курицы'],
		substitutes: ['chicken_thigh', 'turkey_fillet']
	}),
	ingredient('chicken_thigh', 'Куриные бёдра', 'meat', 'g', {
		synonyms: ['бедро курицы'],
		substitutes: ['chicken_breast']
	}),
	ingredient('turkey_fillet', 'Филе индейки', 'meat', 'g', {
		synonyms: ['индейка', 'индюшачье филе'],
		substitutes: ['chicken_breast']
	}),
	ingredient('beef', 'Говядина', 'meat', 'g', {
		synonyms: ['говяжья мякоть', 'мясо говядины'],
		substitutes: ['pork']
	}),
	ingredient('pork', 'Свинина', 'meat', 'g', {
		synonyms: ['свиная мякоть'],
		substitutes: ['beef']
	}),
	ingredient('lamb', 'Баранина', 'meat', 'g', {
		synonyms: ['ягнятина'],
		substitutes: ['beef']
	}),
	ingredient('minced_meat', 'Мясной фарш', 'meat', 'g', {
		synonyms: ['фарш', 'фарш мясной'],
		substitutes: ['minced_chicken']
	}),
	ingredient('minced_chicken', 'Куриный фарш', 'meat', 'g', {
		synonyms: ['фарш из курицы'],
		substitutes: ['minced_meat']
	}),

	// Рыба
	ingredient('salmon', 'Лосось', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['сёмга', 'филе лосося'],
		substitutes: ['pink_salmon']
	}),
	ingredient('pink_salmon', 'Горбуша', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['горбуша свежая', 'филе горбуши'],
		substitutes: ['salmon']
	}),
	ingredient('cod', 'Треска', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['филе трески'],
		substitutes: ['pollock', 'hake']
	}),
	ingredient('pollock', 'Минтай', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['филе минтая'],
		substitutes: ['cod', 'hake']
	}),
	ingredient('hake', 'Хек', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['филе хека'],
		substitutes: ['pollock', 'cod']
	}),
	ingredient('herring', 'Сельдь', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['селедка', 'сельдь солёная'],
		substitutes: ['mackerel']
	}),
	ingredient('mackerel', 'Скумбрия', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['скумбрия свежая'],
		substitutes: ['herring']
	}),
	ingredient('tuna', 'Тунец консервированный', 'fish', 'g', {
		allergens: ['fish'],
		synonyms: ['тунец', 'консервированный тунец']
	}),

	// Морепродукты
	ingredient('shrimp', 'Креветки', 'seafood', 'g', {
		allergens: ['seafood'],
		synonyms: ['креветка', 'креветки очищенные'],
		substitutes: ['squid']
	}),
	ingredient('squid', 'Кальмар', 'seafood', 'g', {
		allergens: ['seafood', 'molluscs'],
		synonyms: ['кальмары', 'филе кальмара'],
		substitutes: ['shrimp']
	}),
	ingredient('mussels', 'Мидии', 'seafood', 'g', {
		allergens: ['seafood', 'molluscs'],
		synonyms: ['мидия', 'мидии в ракушках']
	}),

	// Молочные продукты
	ingredient('milk', 'Молоко', 'dairy', 'ml', {
		allergens: ['milk'],
		synonyms: ['коровье молоко', 'цельное молоко']
	}),
	ingredient('kefir', 'Кефир', 'dairy', 'ml', {
		allergens: ['milk'],
		synonyms: ['кефир натуральный', 'кефир 1%'],
		substitutes: ['yogurt']
	}),
	ingredient('yogurt', 'Йогурт натуральный', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['йогурт', 'натуральный йогурт'],
		substitutes: ['sour_cream', 'kefir']
	}),
	ingredient('sour_cream', 'Сметана', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['сметана 20%', 'сметана 15%'],
		substitutes: ['yogurt']
	}),
	ingredient('cream', 'Сливки', 'dairy', 'ml', {
		allergens: ['milk'],
		synonyms: ['сливки 20%', 'сливки жирные'],
		substitutes: ['sour_cream']
	}),
	ingredient('butter', 'Сливочное масло', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['масло сливочное']
	}),
	ingredient('cottage_cheese', 'Творог', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['творог зернёный', 'творог 5%']
	}),
	ingredient('cheese', 'Сыр твёрдый', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['сыр', 'твёрдый сыр'],
		substitutes: ['mozzarella', 'parmesan']
	}),
	ingredient('mozzarella', 'Моцарелла', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['сыр моцарелла'],
		substitutes: ['cheese']
	}),
	ingredient('parmesan', 'Пармезан', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['сыр пармезан'],
		substitutes: ['cheese']
	}),
	ingredient('feta', 'Сыр фета', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['фета'],
		substitutes: ['cheese']
	}),
	ingredient('condensed_milk', 'Сгущённое молоко', 'dairy', 'g', {
		allergens: ['milk'],
		synonyms: ['сгущёнка']
	}),

	// Яйца
	ingredient('egg', 'Яйцо куриное', 'eggs', 'pcs', {
		allergens: ['eggs'],
		synonyms: ['яйцо', 'яйца куриные']
	}),
	ingredient('quail_egg', 'Перепелиное яйцо', 'eggs', 'pcs', {
		allergens: ['eggs'],
		synonyms: ['перепелиные яйца', 'яйцо перепелиное'],
		substitutes: ['egg']
	}),

	// Мёд
	ingredient('honey', 'Мёд', 'honey', 'g', {
		synonyms: ['мёд натуральный', 'мед цветочный'],
		substitutes: ['sugar']
	}),

	// Крупы, хлеб и макароны
	ingredient('flour', 'Пшеничная мука', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['мука', 'мука пшеничная'],
		substitutes: ['rye_flour']
	}),
	ingredient('rye_flour', 'Ржаная мука', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['мука ржаная'],
		substitutes: ['flour']
	}),
	ingredient('whole_wheat_flour', 'Цельнозерновая мука', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['мука цельнозерновая'],
		substitutes: ['flour']
	}),
	ingredient('semolina', 'Манная крупа', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['манка']
	}),
	ingredient('bread', 'Хлеб пшеничный', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['хлеб', 'белый хлеб', 'батон'],
		substitutes: ['whole_grain_bread']
	}),
	ingredient('whole_grain_bread', 'Хлеб цельнозерновой', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['цельнозерновой хлеб'],
		substitutes: ['bread']
	}),
	ingredient('breadcrumbs', 'Панировочные сухари', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['сухари панировочные'],
		substitutes: ['bread']
	}),
	ingredient('pasta', 'Макароны', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['паста', 'макаронные изделия', 'спагетти'],
		substitutes: ['rice']
	}),
	ingredient('rice_noodles', 'Рисовая лапша', 'grains', 'g', {
		synonyms: ['лапша рисовая', 'рисовая вермишель'],
		substitutes: ['pasta']
	}),
	ingredient('rice', 'Рис', 'grains', 'g', {
		synonyms: ['рис белый', 'рис длиннозерный'],
		substitutes: ['buckwheat', 'bulgur', 'couscous']
	}),
	ingredient('buckwheat', 'Гречневая крупа', 'grains', 'g', {
		synonyms: ['гречка', 'греча'],
		substitutes: ['rice', 'bulgur']
	}),
	ingredient('bulgur', 'Булгур', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['булгур пшеничный'],
		substitutes: ['couscous', 'rice']
	}),
	ingredient('couscous', 'Кускус', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['кускус пшеничный'],
		substitutes: ['bulgur', 'rice']
	}),
	ingredient('pearl_barley', 'Перловая крупа', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['перловка'],
		substitutes: ['rice']
	}),
	ingredient('oats', 'Овсяные хлопья', 'grains', 'g', {
		allergens: ['gluten'],
		synonyms: ['овсянка', 'геркулес']
	}),
	ingredient('millet', 'Пшённая крупа', 'grains', 'g', {
		synonyms: ['пшено', 'пшёнка'],
		substitutes: ['rice']
	}),

	// Бобовые
	ingredient('chickpeas', 'Нут', 'legumes', 'g', {
		synonyms: ['турецкий горох'],
		substitutes: ['white_beans', 'lentils']
	}),
	ingredient('lentils', 'Чечевица красная', 'legumes', 'g', {
		synonyms: ['чечевица', 'красная чечевица'],
		substitutes: ['chickpeas']
	}),
	ingredient('green_lentils', 'Чечевица зелёная', 'legumes', 'g', {
		synonyms: ['зелёная чечевица'],
		substitutes: ['lentils']
	}),
	ingredient('red_beans', 'Фасоль красная', 'legumes', 'g', {
		synonyms: ['фасоль', 'красная фасоль'],
		substitutes: ['white_beans', 'chickpeas']
	}),
	ingredient('white_beans', 'Фасоль белая', 'legumes', 'g', {
		synonyms: ['белая фасоль'],
		substitutes: ['red_beans', 'chickpeas']
	}),
	ingredient('split_peas', 'Горох колотый', 'legumes', 'g', {
		synonyms: ['сухой горох', 'горох'],
		substitutes: ['lentils']
	}),

	// Орехи и семечки
	ingredient('walnut', 'Грецкий орех', 'nuts', 'g', {
		allergens: ['tree_nuts'],
		synonyms: ['грецкие орехи', 'орех грецкий'],
		substitutes: ['almond', 'hazelnut']
	}),
	ingredient('almond', 'Миндаль', 'nuts', 'g', {
		allergens: ['tree_nuts'],
		synonyms: ['миндальные орехи'],
		substitutes: ['cashew', 'hazelnut']
	}),
	ingredient('cashew', 'Кешью', 'nuts', 'g', {
		allergens: ['tree_nuts'],
		synonyms: ['орех кешью'],
		substitutes: ['almond']
	}),
	ingredient('hazelnut', 'Фундук', 'nuts', 'g', {
		allergens: ['tree_nuts'],
		synonyms: ['лесной орех'],
		substitutes: ['almond']
	}),
	ingredient('pine_nuts', 'Кедровые орехи', 'nuts', 'g', {
		allergens: ['tree_nuts'],
		synonyms: ['кедровые орешки'],
		substitutes: ['walnut']
	}),
	ingredient('peanuts', 'Арахис', 'nuts', 'g', {
		allergens: ['peanuts'],
		synonyms: ['земляной орех']
	}),
	ingredient('sesame', 'Кунжут', 'nuts', 'g', {
		allergens: ['sesame'],
		synonyms: ['кунжутные семечки']
	}),
	ingredient('sunflower_seeds', 'Семечки подсолнечника', 'nuts', 'g', {
		synonyms: ['семена подсолнечника', 'семечки']
	}),
	ingredient('pumpkin_seeds', 'Тыквенные семечки', 'nuts', 'g', {
		synonyms: ['семена тыквы'],
		substitutes: ['sunflower_seeds']
	}),

	// Специи и приправы
	ingredient('salt', 'Соль', 'spices', 'g', {
		pantry: true,
		synonyms: ['соль поваренная', 'соль морская']
	}),
	ingredient('pepper', 'Чёрный перец', 'spices', 'g', {
		pantry: true,
		synonyms: ['перец чёрный', 'чёрный перец молотый', 'перец']
	}),
	ingredient('bay_leaf', 'Лавровый лист', 'spices', 'g', {
		synonyms: ['лаврушка', 'лист лавра']
	}),
	ingredient('paprika', 'Паприка', 'spices', 'g', {
		synonyms: ['паприка молотая', 'сладкая паприка']
	}),
	ingredient('cumin', 'Зира', 'spices', 'g', { synonyms: ['кумин', 'зира молотая'] }),
	ingredient('coriander', 'Кориандр', 'spices', 'g', {
		synonyms: ['кориандр молотый', 'семена кориандра']
	}),
	ingredient('cinnamon', 'Корица', 'spices', 'g', { synonyms: ['корица молотая'] }),
	ingredient('oregano', 'Орегано', 'spices', 'g', {
		synonyms: ['душица', 'орегано сушёный'],
		substitutes: ['thyme']
	}),
	ingredient('thyme', 'Тимьян', 'spices', 'g', {
		synonyms: ['чабрец', 'тимьян сушёный'],
		substitutes: ['oregano', 'rosemary']
	}),
	ingredient('rosemary', 'Розмарин', 'spices', 'g', {
		synonyms: ['розмарин сушёный'],
		substitutes: ['thyme']
	}),
	ingredient('turmeric', 'Куркума', 'spices', 'g', { synonyms: ['куркума молотая'] }),
	ingredient('nutmeg', 'Мускатный орех', 'spices', 'g', {
		synonyms: ['мускатный орех молотый']
	}),
	ingredient('chili', 'Перец чили молотый', 'spices', 'g', {
		synonyms: ['чили', 'острый перец', 'кайенский перец']
	}),
	ingredient('cloves', 'Гвоздика', 'spices', 'g', {
		synonyms: ['гвоздика молотая', 'бутоны гвоздики']
	}),
	ingredient('vanilla_sugar', 'Ванильный сахар', 'spices', 'g', {
		synonyms: ['ванилин', 'ванильная пудра']
	}),
	ingredient('curry_powder', 'Карри', 'spices', 'g', {
		synonyms: ['приправа карри', 'карри порошок']
	}),

	// Прочее: масла, соусы, выпечка
	ingredient('water', 'Вода', 'other', 'ml', {
		pantry: true,
		synonyms: ['вода питьевая', 'вода фильтрованная']
	}),
	ingredient('oil', 'Растительное масло', 'other', 'ml', {
		pantry: true,
		synonyms: ['масло растительное', 'подсолнечное масло'],
		substitutes: ['olive_oil']
	}),
	ingredient('olive_oil', 'Оливковое масло', 'other', 'ml', {
		synonyms: ['масло оливковое'],
		substitutes: ['oil']
	}),
	ingredient('sesame_oil', 'Кунжутное масло', 'other', 'ml', {
		allergens: ['sesame'],
		synonyms: ['масло кунжутное']
	}),
	ingredient('sugar', 'Сахар', 'other', 'g', {
		synonyms: ['сахарный песок', 'сахар белый'],
		substitutes: ['honey']
	}),
	ingredient('tomato_paste', 'Томатная паста', 'other', 'g', {
		synonyms: ['томатная паста', 'паста томатная'],
		substitutes: ['canned_tomatoes']
	}),
	ingredient('vinegar', 'Уксус столовый', 'other', 'ml', {
		synonyms: ['уксус', 'уксус 9%']
	}),
	ingredient('soy_sauce', 'Соевый соус', 'other', 'ml', {
		allergens: ['soy', 'gluten'],
		synonyms: ['соевый соус классический']
	}),
	ingredient('mustard', 'Горчица', 'other', 'g', {
		allergens: ['mustard'],
		synonyms: ['горчица столовая']
	}),
	ingredient('mayonnaise', 'Майонез', 'other', 'g', {
		allergens: ['eggs', 'mustard'],
		synonyms: ['майонез провансаль'],
		substitutes: ['sour_cream']
	}),
	ingredient('ketchup', 'Кетчуп', 'other', 'g', { synonyms: ['томатный соус'] }),
	ingredient('lemon_juice', 'Лимонный сок', 'other', 'ml', {
		synonyms: ['сок лимона', 'лимонный сок свежевыжатый'],
		substitutes: ['vinegar']
	}),
	ingredient('coconut_milk', 'Кокосовое молоко', 'other', 'ml', {
		synonyms: ['кокосовое молоко консервированное']
	}),
	ingredient('tofu', 'Тофу', 'other', 'g', {
		allergens: ['soy'],
		synonyms: ['соевый творог']
	}),
	ingredient('olives', 'Оливки', 'other', 'g', { synonyms: ['маслины'] }),
	ingredient('baking_soda', 'Сода пищевая', 'other', 'g', {
		synonyms: ['сода', 'пищевая сода', 'бикарбонат натрия'],
		substitutes: ['baking_powder']
	}),
	ingredient('baking_powder', 'Разрыхлитель теста', 'other', 'g', {
		synonyms: ['разрыхлитель', 'пекарский порошок'],
		substitutes: ['baking_soda']
	}),
	ingredient('starch', 'Крахмал кукурузный', 'other', 'g', {
		synonyms: ['крахмал', 'кукурузный крахмал']
	}),
	ingredient('yeast', 'Дрожжи сухие', 'other', 'g', {
		synonyms: ['дрожжи', 'сухие дрожжи']
	}),
	ingredient('cocoa', 'Какао-порошок', 'other', 'g', { synonyms: ['какао'] })
];
