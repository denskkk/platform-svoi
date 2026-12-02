'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Check, Copy, Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { nativePlatform } from '@/lib/nativeApp';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/appLinks';

/**
 * Посилання-запрошення (QR / месенджер): запам'ятовує код і веде на реєстрацію.
 * У мобільному браузері спершу показує картку із кодом (його можна скопіювати й вставити в застосунку) і кнопки магазинів —
 * код із Safari не потрапляє в застосунок сам, бо в нього окреме сховище.
 */
export default function InvitePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [card, setCard] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const c = String(params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
    try { if (c) localStorage.setItem('svoi_ref', c); } catch { /* приватний режим */ }
    const mobileBrowser = nativePlatform() === 'web' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (c && mobileBrowser) { setCode(c); setCard(true); return; }
    router.replace(c ? `/auth/register?ref=${c}` : '/auth/register');
  }, [params.code, router]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  if (!card) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>;
  const store = /Android/i.test(typeof navigator !== 'undefined' ? navigator.userAgent : '') ? PLAY_STORE_URL : APP_STORE_URL;
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0a1f44] via-[#0a2a5e] to-[#1f4fb5] px-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
        <h1 className="text-xl font-extrabold text-neutral-900">{t('auth.invite.title')}</h1>
        <p className="mt-2 text-sm text-neutral-600">{t('auth.invite.text')}</p>
        <button type="button" onClick={copy} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-neutral-100 px-5 py-3 text-2xl font-extrabold tracking-widest text-neutral-900">
          {code}{copied ? <Check className="h-5 w-5 text-green-600" /> : <Copy className="h-5 w-5 text-neutral-500" />}
        </button>
        {copied && <p className="mt-1 text-xs text-green-700">{t('auth.invite.copied')}</p>}
        <a href={`/auth/register?ref=${code}`} className="mt-5 block rounded-xl bg-primary-500 py-3.5 text-lg font-extrabold text-neutral-900">{t('auth.invite.create')}</a>
        {store && <a href={store} className="mt-3 block rounded-xl border border-neutral-300 py-3 text-base font-bold text-neutral-800">{t('feed.openApp.action')} · {t('feed.openApp.title')}</a>}
      </div>
    </div>
  );
}
