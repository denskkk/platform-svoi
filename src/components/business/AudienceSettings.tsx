'use client';

import { useEffect, useState } from 'react';
import { Loader2, Target } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { authHeaders, jsonHeaders } from '@/lib/feedClient';
import { COUNTRIES } from '@/lib/countries';
import type { Targeting } from '@/lib/businessTargeting';

const inputCls = 'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400';

/** «На кого розрахований бізнес»: тип аудиторії, стать, країни, міста, інтереси. Зберігається окремою кнопкою. */
export function AudienceSettings() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [tg, setTg] = useState<Targeting | null>(null);
  const [countries, setCountries] = useState('');
  const [cities, setCities] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/business-info/targeting', { credentials: 'include', headers: authHeaders(), cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.targeting) { setTg(d.targeting); setCountries(d.targeting.countries.join(', ')); setCities(d.targeting.cities.join(', ')); } })
      .catch(() => {});
  }, []);

  if (!tg) return null;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/business-info/targeting', { method: 'PUT', credentials: 'include', headers: { ...jsonHeaders(), ...authHeaders() }, body: JSON.stringify({ ...tg, countries, cities }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      setTg(d.targeting); setCountries(d.targeting.countries.join(', ')); setCities(d.targeting.cities.join(', '));
      toast.success(t('business.audience.saved'));
    } catch (e: any) {
      toast.error(e?.message || t('feed.toast.actionFailed'));
    } finally {
      setSaving(false);
    }
  };

  const seg = (value: string, current: string, set: (v: any) => void, label: string) => (
    <button key={value} type="button" onClick={() => set(value)} aria-pressed={current === value}
      className={`rounded-full px-3 py-1.5 text-sm font-medium border ${current === value ? 'bg-primary-500 border-primary-500 text-white' : 'bg-white border-neutral-300 text-neutral-700'}`}>{label}</button>
  );

  return (
    <section className="rounded-2xl border border-primary-200 bg-primary-50/50 p-4 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-neutral-900"><Target className="w-5 h-5" /> {t('business.audience.title')}</h2>
        <p className="mt-1 text-sm text-neutral-600">{t('business.audience.lead')}</p>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-neutral-800">{t('business.audience.audienceLabel')}</p>
        <div className="flex flex-wrap gap-2">{(['all', 'people', 'business'] as const).map((v) => seg(v, tg.audience, (x) => setTg({ ...tg, audience: x }), t(`business.audience.audience.${v}`)))}</div>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-neutral-800">{t('business.audience.genderLabel')}</p>
        <div className="flex flex-wrap gap-2">{(['any', 'female', 'male'] as const).map((v) => seg(v, tg.gender, (x) => setTg({ ...tg, gender: x }), t(`business.audience.gender.${v}`)))}</div>
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-neutral-800">{t('business.audience.countries')}</span>
        <input value={countries} onChange={(e) => setCountries(e.target.value)} list="aud-countries" maxLength={400} placeholder={t('business.audience.countriesHint')} className={inputCls} />
        <datalist id="aud-countries">{COUNTRIES.map((c) => <option key={c.uk} value={c.uk} label={locale === 'en' ? c.en : c.uk} />)}</datalist>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-neutral-800">{t('business.audience.cities')}</span>
        <input value={cities} onChange={(e) => setCities(e.target.value)} maxLength={600} placeholder={t('business.audience.citiesHint')} className={inputCls} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-neutral-800">{t('business.audience.interests')}</span>
        <input value={tg.interests} onChange={(e) => setTg({ ...tg, interests: e.target.value })} maxLength={300} placeholder={t('business.audience.interestsHint')} className={inputCls} />
      </label>
      <button type="button" onClick={save} disabled={saving} className="w-full rounded-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-2.5 disabled:opacity-50 inline-flex items-center justify-center gap-2">
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}{t('business.audience.save')}
      </button>
    </section>
  );
}
