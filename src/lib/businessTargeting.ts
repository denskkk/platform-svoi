/**
 * Налаштування аудиторії бізнесу: на кого розраховані його оголошення.
 * Порожні списки означають «усі». Використовується стрічкою «для вас» та пошуком.
 */
export interface Targeting {
  audience: 'all' | 'people' | 'business';
  gender: 'any' | 'male' | 'female';
  countries: string[];
  cities: string[];
  interests: string;
}

export const EMPTY_TARGETING: Targeting = { audience: 'all', gender: 'any', countries: [], cities: [], interests: '' };

const list = (v: unknown, max: number): string[] => {
  const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;\n]/) : [];
  const out: string[] = [];
  raw.forEach((x) => {
    const s = String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (s && !out.some((o) => o.toLowerCase() === s.toLowerCase()) && out.length < max) out.push(s);
  });
  return out;
};

export function sanitizeTargeting(raw: unknown): Targeting {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    audience: r.audience === 'people' || r.audience === 'business' ? r.audience : 'all',
    gender: r.gender === 'male' || r.gender === 'female' ? r.gender : 'any',
    countries: list(r.countries, 30),
    cities: list(r.cities, 50),
    interests: String(r.interests ?? '').trim().slice(0, 300),
  };
}

export interface TargetViewer { gender?: string | null; country?: string | null; city?: string | null; accountType?: string | null }

const has = (arr: string[], v?: string | null) => !!v && arr.some((x) => x.toLowerCase() === v.trim().toLowerCase());

/** Підходить ли користувач під налаштування аудиторії бізнесу */
export function matchesTargeting(tg: Targeting, v: TargetViewer): boolean {
  const isBiz = v.accountType === 'business';
  if (tg.audience === 'business' && !isBiz) return false;
  if (tg.audience === 'people' && isBiz) return false;
  if (tg.gender !== 'any' && v.gender && v.gender !== tg.gender) return false;
  if (tg.countries.length && v.country && !has(tg.countries, v.country)) return false;
  if (tg.cities.length && v.city && !has(tg.cities, v.city)) return false;
  return true;
}
