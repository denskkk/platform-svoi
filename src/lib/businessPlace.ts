/** Де працює бізнес: «Київ · офлайн» (за адресою), «Київ · онлайн» (по всьому місту), «Україна · онлайн» (по всій країні). */
export type ServiceScope = 'offline' | 'city_online' | 'country_online';

interface PlaceSource { serviceScope?: string | null; city?: string | null; country?: string | null; address?: string | null; serviceLocation?: string | null }

/** Якщо власник формат не обрав, визначаємо його: є адреса — офлайн; у «адресі/онлайн» написано онлайн — онлайн. */
export function scopeOf(b: PlaceSource): ServiceScope {
  if (b.serviceScope === 'offline' || b.serviceScope === 'city_online' || b.serviceScope === 'country_online') return b.serviceScope;
  const online = /онлайн|online/i.test(String(b.serviceLocation || '')); // i18n-ignore
  if (online) return b.city ? 'city_online' : 'country_online';
  return 'offline';
}

/** Готовий підпис для картки. `t` — функція перекладу, `countryName` — назва країни, якщо відома. */
export function placeLabel(b: PlaceSource, t: (k: string) => string, countryName?: string): string {
  const scope = scopeOf(b);
  const where = scope === 'country_online' ? (countryName || b.country || t('business.place.ukraine')) : (b.city || countryName || b.country || '');
  return [where, t(scope === 'offline' ? 'business.place.offline' : 'business.place.online')].filter(Boolean).join(' · ');
}
