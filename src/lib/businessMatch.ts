/**
 * Підбір оголошень бізнесу за інтересами користувача: тексти інтересів профілю розкладаються на слова,
 * додатково працюють групи-синоніми (спорт → фітнес/тренер…). Місто збільшує вагу. Чиста функція — без БД.
 */
const GROUPS: Array<{ triggers: string[]; words: string[] }> = [
  { triggers: ['спорт', 'фітнес', 'фитнес', 'біг', 'бег', 'футбол', 'йога', 'зал', 'gym', 'fitness'], words: ['спорт', 'фітнес', 'тренер', 'йога', 'зал', 'fitness'] },
  { triggers: ['краса', 'красот', 'перукар', 'парикмах', 'манікюр', 'маникюр', 'спа', 'масаж', 'beauty'], words: ['краса', 'перукар', 'манікюр', 'салон', 'масаж', 'косметолог', 'beauty'] },
  { triggers: ['кафе', 'ресторан', 'кухн', 'піца', 'пицца', 'суші', 'суши', 'шаурм', 'їжа', 'еда', 'food'], words: ['кафе', 'ресторан', 'піца', 'суші', 'шаурма', 'харчування', 'food'] },
  { triggers: ['авто', 'машин', 'car', 'водій', 'водитель'], words: ['авто', 'сто', 'мийка', 'шини', 'автосалон', 'car'] },
  { triggers: ['рибал', 'рыбал', 'полюв', 'охот', 'туризм', 'похід', 'поход', 'кемпінг'], words: ['риболовля', 'мисливство', 'туризм', 'кемпінг'] },
  { triggers: ['ремонт', 'електрик', 'электрик', 'сантехнік', 'сантехник', 'клінінг', 'клининг', 'будів', 'строит', 'садов'], words: ['ремонт', 'клінінг', 'електрик', 'сантехнік', 'будівництво', 'садівник'] },
];

export interface InterestUser {
  hobbies?: string | null; outdoorActivities?: string | null; lifestyle?: string | null; sports?: string | null;
  cuisinePreference?: string | null; profession?: string | null; hasCar?: boolean | null;
  beautyServices?: unknown; usesServices?: unknown; city?: string | null; country?: string | null;
}

const trueKeys = (v: unknown): string[] => (v && typeof v === 'object' ? Object.entries(v as Record<string, unknown>).filter(([, x]) => !!x).map(([k]) => k) : []);
const stem = (w: string) => (w.length >= 7 ? w.slice(0, -2) : w.length >= 5 ? w.slice(0, -1) : w);

/** Токени інтересів із вагами: власні слова профілю — 1, слова зі спорідненої групи — 2. */
export function interestTokens(u: InterestUser): Map<string, number> {
  const text = [u.hobbies, u.outdoorActivities, u.lifestyle, u.sports, u.cuisinePreference, u.profession, u.hasCar ? 'авто' : '', ...trueKeys(u.beautyServices), ...trueKeys(u.usesServices)]
    .filter(Boolean).join(' ').toLowerCase();
  const tokens = new Map<string, number>();
  text.split(/[\s,.;:!?/()-]+/).filter((w) => w.length >= 4).forEach((w) => tokens.set(stem(w), 1));
  GROUPS.forEach((g) => { if (g.triggers.some((tr) => text.includes(tr))) g.words.forEach((w) => tokens.set(stem(w), 2)); });
  return tokens;
}

export function scoreListing(tokens: Map<string, number>, text: string, listingCity: string | null, listingCountry: string | null, user: InterestUser): number {
  const hay = text.toLowerCase();
  let score = 0;
  tokens.forEach((w, tok) => { if (hay.includes(tok)) score += w; });
  const same = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  if (same(listingCity, user.city)) score += 2;
  if (same(listingCountry, user.country)) score += 1;
  return score;
}
