/** Країни для вибору місця проживання (значення зберігається українською, як і міста). Користувач може ввести й іншу. */

import type { Locale } from '@/i18n/config';

export const COUNTRIES: Array<{ uk: string; en: string }> = [
  { uk: 'Україна', en: 'Ukraine' }, // i18n-ignore
  { uk: 'Чехія', en: 'Czechia' }, // i18n-ignore
  { uk: 'Польща', en: 'Poland' }, // i18n-ignore
  { uk: 'Німеччина', en: 'Germany' }, // i18n-ignore
  { uk: 'Словаччина', en: 'Slovakia' }, // i18n-ignore
  { uk: 'Австрія', en: 'Austria' }, // i18n-ignore
  { uk: 'Угорщина', en: 'Hungary' }, // i18n-ignore
  { uk: 'Румунія', en: 'Romania' }, // i18n-ignore
  { uk: 'Молдова', en: 'Moldova' }, // i18n-ignore
  { uk: 'Болгарія', en: 'Bulgaria' }, // i18n-ignore
  { uk: 'Литва', en: 'Lithuania' }, // i18n-ignore
  { uk: 'Латвія', en: 'Latvia' }, // i18n-ignore
  { uk: 'Естонія', en: 'Estonia' }, // i18n-ignore
  { uk: 'Фінляндія', en: 'Finland' }, // i18n-ignore
  { uk: 'Швеція', en: 'Sweden' }, // i18n-ignore
  { uk: 'Норвегія', en: 'Norway' }, // i18n-ignore
  { uk: 'Данія', en: 'Denmark' }, // i18n-ignore
  { uk: 'Нідерланди', en: 'Netherlands' }, // i18n-ignore
  { uk: 'Бельгія', en: 'Belgium' }, // i18n-ignore
  { uk: 'Люксембург', en: 'Luxembourg' }, // i18n-ignore
  { uk: 'Франція', en: 'France' }, // i18n-ignore
  { uk: 'Іспанія', en: 'Spain' }, // i18n-ignore
  { uk: 'Португалія', en: 'Portugal' }, // i18n-ignore
  { uk: 'Італія', en: 'Italy' }, // i18n-ignore
  { uk: 'Швейцарія', en: 'Switzerland' }, // i18n-ignore
  { uk: 'Ліхтенштейн', en: 'Liechtenstein' }, // i18n-ignore
  { uk: 'Велика Британія', en: 'United Kingdom' }, // i18n-ignore
  { uk: 'Ірландія', en: 'Ireland' }, // i18n-ignore
  { uk: 'Ісландія', en: 'Iceland' }, // i18n-ignore
  { uk: 'Греція', en: 'Greece' }, // i18n-ignore
  { uk: 'Кіпр', en: 'Cyprus' }, // i18n-ignore
  { uk: 'Мальта', en: 'Malta' }, // i18n-ignore
  { uk: 'Хорватія', en: 'Croatia' }, // i18n-ignore
  { uk: 'Словенія', en: 'Slovenia' }, // i18n-ignore
  { uk: 'Сербія', en: 'Serbia' }, // i18n-ignore
  { uk: 'Боснія і Герцеговина', en: 'Bosnia and Herzegovina' }, // i18n-ignore
  { uk: 'Чорногорія', en: 'Montenegro' }, // i18n-ignore
  { uk: 'Північна Македонія', en: 'North Macedonia' }, // i18n-ignore
  { uk: 'Албанія', en: 'Albania' }, // i18n-ignore
  { uk: 'Косово', en: 'Kosovo' }, // i18n-ignore
  { uk: 'Грузія', en: 'Georgia' }, // i18n-ignore
  { uk: 'Вірменія', en: 'Armenia' }, // i18n-ignore
  { uk: 'Азербайджан', en: 'Azerbaijan' }, // i18n-ignore
  { uk: 'Туреччина', en: 'Turkey' }, // i18n-ignore
  { uk: 'Ізраїль', en: 'Israel' }, // i18n-ignore
  { uk: 'Об’єднані Арабські Емірати', en: 'United Arab Emirates' }, // i18n-ignore
  { uk: 'Саудівська Аравія', en: 'Saudi Arabia' }, // i18n-ignore
  { uk: 'Катар', en: 'Qatar' }, // i18n-ignore
  { uk: 'Єгипет', en: 'Egypt' }, // i18n-ignore
  { uk: 'Марокко', en: 'Morocco' }, // i18n-ignore
  { uk: 'Туніс', en: 'Tunisia' }, // i18n-ignore
  { uk: 'ПАР', en: 'South Africa' }, // i18n-ignore
  { uk: 'США', en: 'United States' }, // i18n-ignore
  { uk: 'Канада', en: 'Canada' }, // i18n-ignore
  { uk: 'Мексика', en: 'Mexico' }, // i18n-ignore
  { uk: 'Бразилія', en: 'Brazil' }, // i18n-ignore
  { uk: 'Аргентина', en: 'Argentina' }, // i18n-ignore
  { uk: 'Чилі', en: 'Chile' }, // i18n-ignore
  { uk: 'Колумбія', en: 'Colombia' }, // i18n-ignore
  { uk: 'Китай', en: 'China' }, // i18n-ignore
  { uk: 'Японія', en: 'Japan' }, // i18n-ignore
  { uk: 'Південна Корея', en: 'South Korea' }, // i18n-ignore
  { uk: 'Індія', en: 'India' }, // i18n-ignore
  { uk: 'В’єтнам', en: 'Vietnam' }, // i18n-ignore
  { uk: 'Таїланд', en: 'Thailand' }, // i18n-ignore
  { uk: 'Індонезія', en: 'Indonesia' }, // i18n-ignore
  { uk: 'Сінгапур', en: 'Singapore' }, // i18n-ignore
  { uk: 'Філіппіни', en: 'Philippines' }, // i18n-ignore
  { uk: 'Казахстан', en: 'Kazakhstan' }, // i18n-ignore
  { uk: 'Узбекистан', en: 'Uzbekistan' }, // i18n-ignore
  { uk: 'Австралія', en: 'Australia' }, // i18n-ignore
  { uk: 'Нова Зеландія', en: 'New Zealand' }, // i18n-ignore
];

export function countryLabel(uk: string | null | undefined, locale: Locale | string): string {
  if (!uk) return '';
  if (locale === 'uk') return uk;
  return COUNTRIES.find((c) => c.uk === uk)?.en || uk;
}

/** Те, що ввів/обрав користувач (будь-якою мовою), → значення для збереження (українська назва, якщо знайшли). */
export function countryValue(input: string): string {
  const v = input.trim();
  if (!v) return '';
  const low = v.toLowerCase();
  return COUNTRIES.find((c) => c.uk.toLowerCase() === low || c.en.toLowerCase() === low)?.uk || v;
}

/** Підказки міст за країною (українською, як і решта міст). Користувач може ввести будь-яке місто. */
const FOREIGN_CITIES: Record<string, string[]> = {
  'Австрія': ['Відень', 'Грац', 'Лінц', 'Зальцбург', 'Інсбрук', 'Клагенфурт', 'Санкт-Пельтен', 'Філлах'], // i18n-ignore
  'Німеччина': ['Берлін', 'Мюнхен', 'Гамбург', 'Франкфурт', 'Кельн', 'Штутгарт', 'Дюссельдорф', 'Дрезден', 'Лейпциг', 'Ганновер'], // i18n-ignore
  'Польща': ['Варшава', 'Краків', 'Вроцлав', 'Познань', 'Гданськ', 'Лодзь', 'Катовіце', 'Люблін', 'Щецін'], // i18n-ignore
  'Чехія': ['Прага', 'Брно', 'Острава', 'Пльзень', 'Оломоуц', 'Ліберець'], // i18n-ignore
  'Словаччина': ['Братислава', 'Кошице', 'Пряшів', 'Жиліна', 'Нітра'], // i18n-ignore
  'Італія': ['Рим', 'Мілан', 'Неаполь', 'Турин', 'Болонья', 'Флоренція', 'Венеція'], // i18n-ignore
  'Іспанія': ['Мадрид', 'Барселона', 'Валенсія', 'Севілья', 'Малага', 'Аліканте'], // i18n-ignore
  'Португалія': ['Лісабон', 'Порту', 'Фару', 'Брага'], // i18n-ignore
  'Велика Британія': ['Лондон', 'Манчестер', 'Бірмінгем', 'Единбург', 'Ліверпуль', 'Лідс'], // i18n-ignore
  'Ірландія': ['Дублін', 'Корк', 'Голвей', 'Лімерік'], // i18n-ignore
  'Нідерланди': ['Амстердам', 'Роттердам', 'Гаага', 'Утрехт', 'Ейндговен'], // i18n-ignore
  'Швейцарія': ['Цюрих', 'Женева', 'Берн', 'Базель', 'Лозанна'], // i18n-ignore
  'Австралія': ['Сідней', 'Мельбурн', 'Брисбен', 'Перт', 'Аделаїда', 'Канберра'], // i18n-ignore
  'Канада': ['Торонто', 'Ванкувер', 'Монреаль', 'Калгарі', 'Оттава', 'Едмонтон'], // i18n-ignore
  'США': ['Нью-Йорк', 'Чикаго', 'Лос-Анджелес', 'Х’юстон', 'Філадельфія', 'Сіетл', 'Сакраменто'], // i18n-ignore
};

/** Міста для підказки: null — країну не вказано або це Україна (тоді беруться українські міста), для відомих країн — їхні міста, для інших порожньо */
export function foreignCities(country: string | null | undefined): string[] | null {
  const c = (country || '').trim().toLowerCase();
  if (!c || c === 'ukraine' || c === COUNTRIES[0].uk.toLowerCase()) return null;
  const key = Object.keys(FOREIGN_CITIES).find((k) => k.toLowerCase() === c);
  return key ? FOREIGN_CITIES[key] : [];
}
