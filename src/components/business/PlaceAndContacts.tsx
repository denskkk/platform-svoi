'use client';

import { useEffect, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useI18n } from '@/i18n/client';
import { authHeaders, jsonHeaders } from '@/lib/feedClient';

const inputCls = 'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400';
interface Person { id: number; firstName: string; lastName: string; avatarUrl: string | null; city?: string | null }

/** «Де працює бізнес» (офлайн / онлайн по місту / онлайн по країні) і адміністратор для зв'язку по замовленнях. */
export function PlaceAndContacts() {
  const { t } = useI18n();
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const [scope, setScope] = useState('');
  const [admin, setAdmin] = useState<Person | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Person[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch('/api/business-info', { credentials: 'include', headers: authHeaders(), cache: 'no-store' });
        const d = r.ok ? await r.json() : null;
        const bi = d?.businessInfo;
        if (!bi) return;
        setScope(bi.serviceScope || '');
        if (bi.adminUserId) {
          const pr = await fetch(`/api/profile/${bi.adminUserId}`, { credentials: 'include', headers: authHeaders(), cache: 'no-store' });
          const pd = pr.ok ? await pr.json() : null;
          const u = pd?.user || pd;
          if (u?.id) setAdmin({ id: u.id, firstName: u.firstName, lastName: u.lastName, avatarUrl: u.avatarUrl });
        }
        setLoaded(true);
      } catch { /* форма просто не з'явиться */ }
    })();
  }, []);

  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) { setFound([]); return; }
    const id = setTimeout(() => {
      fetch(`/api/users?q=${encodeURIComponent(s)}&limit=6`, { credentials: 'include', headers: authHeaders(), cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setFound((d?.users || []) as Person[]))
        .catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(id);
  }, [q]);

  if (!loaded) return null;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/business-info', { method: 'PUT', credentials: 'include', headers: { ...jsonHeaders(), ...authHeaders() }, body: JSON.stringify({ serviceScope: scope || null, adminUserId: admin?.id ?? null }) });
      if (!res.ok) throw new Error();
      toast.success(t('business.cabinet.saved2'));
    } catch {
      toast.error(t('business.cabinet.failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-neutral-900"><MapPin className="h-5 w-5 text-primary-600" />{t('business.cabinet.placeTitle')}</h2>
      <div>
        <label htmlFor="biz-scope" className="mb-1 block text-sm font-medium text-neutral-700">{t('business.cabinet.scopeLabel')}</label>
        <select id="biz-scope" value={scope} onChange={(e) => setScope(e.target.value)} className={inputCls}>
          <option value="">{t('business.cabinet.scopeAuto')}</option>
          <option value="offline">{t('business.cabinet.scopeOffline')}</option>
          <option value="city_online">{t('business.cabinet.scopeCity')}</option>
          <option value="country_online">{t('business.cabinet.scopeCountry')}</option>
        </select>
      </div>

      <div>
        <h3 className="text-sm font-bold text-neutral-900">{t('business.cabinet.adminTitle')}</h3>
        <p className="mb-2 text-xs text-neutral-500">{t('business.cabinet.adminHint')}</p>
        {admin ? (
          <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-2.5">
            <UserAvatar src={admin.avatarUrl} alt="" fallbackName={`${admin.firstName} ${admin.lastName}`} className="h-9 w-9 rounded-full" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{admin.firstName} {admin.lastName}</span>
            <button type="button" onClick={() => setAdmin(null)} className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-700 ring-1 ring-neutral-200"><X className="h-3.5 w-3.5" />{t('business.cabinet.adminClear')}</button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('business.cabinet.adminSearch')} aria-label={t('business.cabinet.adminSearch')} className={`${inputCls} pl-9`} />
            </div>
            {found.length > 0 && (
              <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                {found.map((u) => (
                  <li key={u.id}>
                    <button type="button" onClick={() => { setAdmin(u); setQ(''); setFound([]); }} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-neutral-50">
                      <UserAvatar src={u.avatarUrl} alt="" fallbackName={`${u.firstName} ${u.lastName}`} className="h-8 w-8 rounded-full" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{u.firstName} {u.lastName}</span>
                      {u.city && <span className="text-xs text-neutral-500">{u.city}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-neutral-400">{t('business.cabinet.adminNone')}</p>
          </div>
        )}
      </div>

      <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-extrabold text-neutral-900 disabled:opacity-60">
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}{t('business.cabinet.save')}
      </button>
    </section>
  );
}
