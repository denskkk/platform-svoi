'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { authHeaders } from '@/lib/feedClient';
import { ListingCard } from '@/components/listings/ListingCard';
import type { ListingCardData } from '@/components/listings/helpers';

const HIDE_KEY = 'svoi_biz_for_you_hidden';
const HIDE_MS = 7 * 24 * 60 * 60 * 1000;

/** «Бізнес за вашими інтересами» у стрічці: оголошення бізнесів, що збігаються з інтересами й містом. Можна сховати на тиждень. */
export function BusinessForYouStrip({ canSave, round = 0 }: { canSave: boolean; round?: number }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ListingCardData[]>([]);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    let off = false;
    try {
      const at = Number(localStorage.getItem(HIDE_KEY) || 0);
      if (at && Date.now() - at < HIDE_MS) return;
    } catch { /* сховище недоступне — показуємо */ }
    setHidden(false);
    fetch('/api/listings/for-you', { credentials: 'include', headers: authHeaders(), cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!off) setItems(d.listings || []); })
      .catch(() => undefined);
    return () => { off = true; };
  }, []);

  if (hidden || items.length === 0) return null;
  const shown = Array.from({ length: Math.min(4, items.length) }, (_, i) => items[(round * 3 + i) % items.length]);
  const hide = () => { try { localStorage.setItem(HIDE_KEY, String(Date.now())); } catch { /* ignore */ } setHidden(true); };
  return (
    <section className="space-y-2 rounded-lg bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.12)]" aria-label={t('feed.businessForYou.title')}>
      <div className="flex items-start justify-between gap-2 px-0.5">
        <div>
          <h3 className="text-base font-bold text-neutral-900">{t('feed.businessForYou.title')}</h3>
          <p className="text-xs text-neutral-500">{t('feed.businessForYou.hint')}</p>
        </div>
        <button type="button" onClick={hide} aria-label={t('feed.businessForYou.hide')} title={t('feed.businessForYou.hide')} className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100"><X className="h-4 w-4" /></button>
      </div>
      <ul className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none]">
        {shown.map((l) => (
          <li key={l.id} className="w-44 shrink-0 snap-start">
            <ListingCard listing={l} canSave={canSave} onSavedChange={(id, saved) => setItems((prev) => prev.map((x) => (x.id === id ? { ...x, saved } : x)))} />
          </li>
        ))}
      </ul>
    </section>
  );
}
