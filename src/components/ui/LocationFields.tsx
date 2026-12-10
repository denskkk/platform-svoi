'use client';

import { MapPin } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { COUNTRIES, countryLabel, countryValue, foreignCities } from '@/lib/countries';
import { cities as UA_CITIES, getCityName } from '@/lib/constants';

export interface LocationValue { originCountry: string; originCity: string; country: string; city: string }
export const EMPTY_LOCATION: LocationValue = { originCountry: 'Україна', originCity: '', country: 'Україна', city: '' }; // i18n-ignore

const cls = 'block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-primary-500';

/** Чи заповнено обов'язкове: звідки родом і де живе зараз (країна + місто). */
export function locationComplete(v: LocationValue): boolean {
  return !!(v.originCountry.trim() && v.originCity.trim() && v.country.trim() && v.city.trim());
}

function Group({ id, title, country, city, onCountry, onCity, required }: {
  id: string; title: string; country: string; city: string; onCountry: (v: string) => void; onCity: (v: string) => void; required: boolean;
}) {
  const { t, locale } = useI18n();
  const list = foreignCities(country) ?? UA_CITIES;
  return (
    <fieldset className="space-y-3 rounded-xl border border-neutral-200 p-3">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-neutral-800"><MapPin className="h-4 w-4 text-primary-600" aria-hidden />{title}</legend>
      <div>
        <label htmlFor={`${id}-country`} className="mb-1 block text-xs font-medium text-neutral-600">{t('common.location.country')}</label>
        <select id={`${id}-country`} required={required} value={country} onChange={(e) => onCountry(countryValue(e.target.value))} className={cls}>
          {COUNTRIES.map((c) => <option key={c.uk} value={c.uk}>{countryLabel(c.uk, locale)}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-city`} className="mb-1 block text-xs font-medium text-neutral-600">{t('common.location.city')}</label>
        <input id={`${id}-city`} required={required} list={`${id}-cities`} value={city} onChange={(e) => onCity(e.target.value.slice(0, 100))} autoComplete="off" maxLength={100} placeholder={t('common.location.cityPlaceholder')} className={cls} />
        <datalist id={`${id}-cities`}>{list.map((c) => <option key={c} value={c} label={getCityName(c, locale)} />)}</datalist>
      </div>
    </fieldset>
  );
}

/** Два обов'язкові блоки реєстрації: «Звідки ви родом» і «Де ви зараз проживаєте» (країна й місто в кожному). */
export function LocationFields({ value, onChange, required = true }: { value: LocationValue; onChange: (v: LocationValue) => void; required?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <Group id="origin" title={t('common.location.originTitle')} required={required} country={value.originCountry} city={value.originCity}
        onCountry={(v) => onChange({ ...value, originCountry: v })} onCity={(v) => onChange({ ...value, originCity: v })} />
      <Group id="living" title={t('common.location.livingTitle')} required={required} country={value.country} city={value.city}
        onCountry={(v) => onChange({ ...value, country: v, city: '' })} onCity={(v) => onChange({ ...value, city: v })} />
      <p className="text-xs text-neutral-500">{t('common.location.hint')}</p>
    </div>
  );
}
