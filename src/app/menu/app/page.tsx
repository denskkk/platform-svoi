'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Contact, Fingerprint, QrCode, ScanLine, Smartphone, Star } from 'lucide-react';
import { MenuGroup, MenuShell } from '@/components/cabinet/MenuShell';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { authHeaders, readStoredUser } from '@/lib/feedClient';
import { isAppPath, SITE_URL } from '@/lib/appLinks';
import { biometricAvailable, enableMotion, forgetLogin, hasSavedLogin, haptic, isNative, maybeAskReview, pickContacts, scanQr, type PhoneContact } from '@/lib/native';
import { isLite, LITE_KEY } from '@/lib/perf';

/** «Можливості застосунку»: сканер QR, запрошення з контактів, вхід за біометрією, «струсни — рахунок», оцінка. */
export default function AppFeaturesPage() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [native, setNative] = useState(false);
  const [bio, setBio] = useState<{ available: boolean; saved: boolean }>({ available: false, saved: false });
  const [shake, setShake] = useState(false);
  const [lite, setLite] = useState(false);
  const [isBiz, setIsBiz] = useState(false);
  const [contacts, setContacts] = useState<PhoneContact[] | null>(null);
  const [q, setQ] = useState('');
  const [refCode, setRefCode] = useState('');
  const [plugins, setPlugins] = useState<string[]>([]);

  useEffect(() => {
    setNative(isNative());
    try { setPlugins(((window as any).Capacitor?.PluginHeaders || []).map((h: { name: string }) => h.name).sort()); } catch { /* ignore */ }
    try { setShake(localStorage.getItem('svoi_shake_invoice') === '1'); } catch { /* ignore */ }
    setLite(isLite());
    setIsBiz(readStoredUser()?.accountType === 'business');
    Promise.all([biometricAvailable(), hasSavedLogin()]).then(([available, saved]) => setBio({ available, saved }));
    fetch('/api/me/cabinet', { credentials: 'include', headers: authHeaders(), cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => d?.refCode && setRefCode(d.refCode)).catch(() => undefined);
  }, []);

  const scan = async () => {
    haptic('light');
    const text = await scanQr();
    if (!text) return;
    try {
      const u = new URL(text);
      if (u.host === new URL(SITE_URL).host && isAppPath(u.pathname)) { router.push(`${u.pathname}${u.search}`); return; }
    } catch { /* не посилання */ }
    toast.error(t('cabinet.app.scanUnknown'));
  };

  const openContacts = async () => {
    haptic('light');
    const list = await pickContacts();
    setContacts(list || []);
    if (!list || !list.length) toast.info(t('cabinet.app.inviteNone'));
  };
  const invite = (c: PhoneContact) => {
    const link = `${SITE_URL}/invite/${refCode}`;
    const body = encodeURIComponent(t('cabinet.app.inviteSms', { link }));
    haptic('success');
    window.location.href = `sms:${c.phone.replace(/[^\d+]/g, '')}?&body=${body}`;
  };
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (contacts || []).filter((c) => !s || c.name.toLowerCase().includes(s) || c.phone.includes(s)).slice(0, 60);
  }, [contacts, q]);

  const toggleShake = async () => {
    const next = !shake;
    if (next && !(await enableMotion())) { toast.error(t('cabinet.app.shakeDenied')); return; }
    try { localStorage.setItem('svoi_shake_invoice', next ? '1' : '0'); } catch { /* ignore */ }
    setShake(next);
    window.dispatchEvent(new Event('svoi:shake-changed'));
    haptic('select');
  };
  const toggleLite = () => {
    const next = !lite;
    try { localStorage.setItem(LITE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
    setLite(next);
    window.dispatchEvent(new Event('svoi:lite-changed'));
    haptic('select');
  };
  const forget = async () => { await forgetLogin(); setBio((b) => ({ ...b, saved: false })); };

  const card = 'rounded-2xl bg-white border border-neutral-100 p-4 space-y-3';
  const btn = 'inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2.5 text-sm font-extrabold text-neutral-900 active:scale-[.98]';

  return (
    <MenuShell title={t('cabinet.app.title')}>
      {!native && <div className="rounded-2xl bg-white border border-neutral-100 p-5 text-center text-sm text-neutral-600"><Smartphone className="mx-auto mb-2 h-6 w-6 text-neutral-400" />{t('cabinet.app.nativeOnly')}</div>}

      {native && (
        <>
          <MenuGroup>
            <div className={card}>
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-900"><ScanLine className="h-5 w-5" />{t('cabinet.app.scanTitle')}</h2>
              <p className="text-sm text-neutral-600">{t('cabinet.app.scanText')}</p>
              <button type="button" onClick={scan} className={btn}><QrCode className="h-4 w-4" />{t('cabinet.app.scanBtn')}</button>
            </div>

            <div className={card}>
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-900"><Contact className="h-5 w-5" />{t('cabinet.app.inviteTitle')}</h2>
              <p className="text-sm text-neutral-600">{t('cabinet.app.inviteText')}</p>
              {contacts === null ? (
                <button type="button" onClick={openContacts} disabled={!refCode} className={`${btn} disabled:opacity-50`}>{t('cabinet.app.inviteBtn')}</button>
              ) : (
                <>
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('cabinet.app.inviteSearch')} className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
                  <ul className="max-h-80 divide-y divide-neutral-100 overflow-y-auto">
                    {shown.map((c, i) => (
                      <li key={`${c.phone}-${i}`} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0"><p className="truncate text-sm font-semibold text-neutral-900">{c.name}</p><p className="truncate text-xs text-neutral-500">{c.phone}</p></div>
                        <button type="button" onClick={() => invite(c)} className="shrink-0 rounded-lg bg-primary-500 px-3 py-1.5 text-xs font-extrabold text-neutral-900">{t('cabinet.app.inviteSend')}</button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            {bio.available && (
              <div className={card}>
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-900"><Fingerprint className="h-5 w-5" />{t('cabinet.app.bioTitle')}</h2>
                <p className="text-sm text-neutral-600">{bio.saved ? t('cabinet.app.bioOn') : t('cabinet.app.bioOff')}</p>
                {bio.saved && <button type="button" onClick={forget} className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-semibold text-neutral-700">{t('cabinet.app.bioForget')}</button>}
              </div>
            )}

            <div className={card}>
              <h2 className="text-sm font-extrabold text-neutral-900">{t('cabinet.app.liteTitle')}</h2>
              <p className="text-sm text-neutral-600">{t('cabinet.app.liteText')}</p>
              <button type="button" onClick={toggleLite} role="switch" aria-checked={lite} aria-label={t('cabinet.app.liteTitle')} className={`relative h-7 w-12 rounded-full transition-colors ${lite ? 'bg-primary-500' : 'bg-neutral-300'}`}>
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${lite ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </div>

            {isBiz && (
              <div className={card}>
                <h2 className="text-sm font-extrabold text-neutral-900">{t('cabinet.app.shakeTitle')}</h2>
                <p className="text-sm text-neutral-600">{t('cabinet.app.shakeText')}</p>
                <button type="button" onClick={toggleShake} role="switch" aria-checked={shake} className={`relative h-7 w-12 rounded-full transition-colors ${shake ? 'bg-primary-500' : 'bg-neutral-300'}`}>
                  <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${shake ? 'left-[22px]' : 'left-0.5'}`} />
                </button>
              </div>
            )}

            <div className={card}>
              <h2 className="text-sm font-extrabold text-neutral-900">{t('cabinet.app.diagTitle')}</h2>
              <p className="text-sm text-neutral-600">{t('cabinet.app.diagText')}</p>
              <p className="text-sm font-semibold text-neutral-900">{plugins.length ? t('cabinet.app.diagCount', { n: plugins.length }) : t('cabinet.app.diagNone')}</p>
              <p className="text-xs leading-relaxed text-neutral-500 break-words selectable">{plugins.join(', ')}</p>
            </div>

            <div className={card}>
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-900"><Star className="h-5 w-5" />{t('cabinet.app.rateTitle')}</h2>
              <button type="button" onClick={() => { try { localStorage.removeItem('svoi_review_asked'); } catch { /* ignore */ } maybeAskReview(); }} className={btn}>{t('cabinet.app.rateBtn')}</button>
            </div>
          </MenuGroup>
        </>
      )}
    </MenuShell>
  );
}
