'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Search, Send, Users, X } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { authHeaders, jsonHeaders } from '@/lib/feedClient';
import { cn } from '@/lib/utils';

interface Row { key: string; kind: 'dm' | 'group'; id: number; name: string; avatarUrl: string | null; sub: string }

/**
 * «Надіслати в чат»: список особистих і групових чатів, у кожного — кнопка «Надіслати».
 * Повідомлення = необов’язковий коментар + посилання на допис (чат робить посилання клікабельним).
 */
export function ShareToChatSheet({ url, onClose, onMore }: { url: string; onClose: () => void; onMore?: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    (async () => {
      const get = (u: string): Promise<any> => fetch(u, { credentials: 'include', headers: authHeaders() }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      const [dm, gr] = await Promise.all([get('/api/conversations'), get('/api/group-chats')]);
      if (!alive) return;
      const list: (Row & { at: number })[] = [];
      for (const c of dm.conversations || []) {
        const u = c.otherUser || {};
        list.push({ key: `dm:${c.id}`, kind: 'dm', id: c.id, name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || '—', avatarUrl: u.avatarUrl || null, sub: '', at: +new Date(c.lastMessageAt || c.createdAt || 0) });
      }
      for (const g of gr.chats || []) {
        list.push({ key: `g:${g.id}`, kind: 'group', id: g.id, name: g.title, avatarUrl: null, sub: t('feed.shareSheet.members', { count: g.members }), at: +new Date(g.lastMessageAt || 0) });
      }
      list.sort((a, b) => b.at - a.at);
      setRows(list);
    })();
    return () => { alive = false; };
  }, [t]);

  const shown = useMemo(() => (rows || []).filter((r) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())), [rows, q]);

  const send = async (r: Row) => {
    if (busy || sent.has(r.key)) return;
    setBusy(r.key);
    try {
      const content = [note.trim(), url].filter(Boolean).join('\n');
      const ep = r.kind === 'dm' ? `/api/conversations/${r.id}/messages` : `/api/group-chats/${r.id}/messages`;
      const res = await fetch(ep, { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ content }) });
      if (!res.ok) throw new Error();
      setSent((s) => new Set(s).add(r.key));
    } catch {
      toast.error(t('feed.toast.actionFailed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={t('feed.shareSheet.title')} onClick={onClose}>
      <div className="flex max-h-[85%] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
          <h2 className="font-bold text-neutral-900">{t('feed.shareSheet.title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('feed.post.menuClose')} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-neutral-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-2 px-4 pt-3">
          <label className="flex items-center gap-2 rounded-full bg-neutral-100 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-neutral-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('feed.shareSheet.search')} className="min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm" />
          </label>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t('feed.shareSheet.note')} className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-base outline-none focus:ring-2 focus:ring-primary-300 md:text-sm" />
        </div>
        <ul className="mt-2 flex-1 overflow-y-auto px-2 pb-2">
          {rows === null && <li className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-neutral-400" /></li>}
          {rows !== null && shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-neutral-500">{t('feed.shareSheet.empty')}</li>}
          {shown.map((r) => (
            <li key={r.key} className="flex items-center gap-3 rounded-xl px-2 py-2">
              {r.kind === 'group'
                ? <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700"><Users className="h-5 w-5" /></span>
                : <UserAvatar src={r.avatarUrl} alt={r.name} fallbackName={r.name} className="h-10 w-10 shrink-0 rounded-full" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-neutral-900">{r.name}</span>
                {r.sub && <span className="block truncate text-xs text-neutral-500">{r.sub}</span>}
              </span>
              <button type="button" onClick={() => send(r)} disabled={busy === r.key || sent.has(r.key)}
                className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition active:scale-95', sent.has(r.key) ? 'bg-green-50 text-green-700' : 'bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-60')}>
                {busy === r.key ? <Loader2 className="h-4 w-4 animate-spin" /> : sent.has(r.key) ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                {sent.has(r.key) ? t('feed.shareSheet.sent') : t('feed.shareSheet.send')}
              </button>
            </li>
          ))}
        </ul>
        {onMore && (
          <div className="border-t border-neutral-200 p-3 pb-[calc(0.75rem+var(--safe-area-inset-bottom,0px))]">
            <button type="button" onClick={() => { onClose(); onMore(); }} className="w-full rounded-full border border-neutral-200 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">{t('feed.shareSheet.more')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
