'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, EyeOff, ExternalLink, MessageSquare, Eye, Check } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { jsonHeaders } from '@/lib/feedClient';

interface Item {
  postId: number;
  status: string;
  reasons: string[];
  hidden: boolean;
  createdAt: string;
  content: string;
  images: string[];
  videoCount: number;
  author: { id: number; firstName: string; lastName: string; email: string; accountType: string; isActive: boolean; city?: string | null; country?: string | null };
}

const TABS = ['new', 'recent', 'contacted', 'hidden', 'dismissed'] as const;

/** Админ видит посты с личных аккаунтов, помеченные как реклама, и может написать автору, скрыть пост или снять подозрение. */
export default function AdminPostsReviewPage() {
  const { t, formatDate } = useI18n();
  const toast = useToast();
  const [tab, setTab] = useState<(typeof TABS)[number]>('new');
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [composeFor, setComposeFor] = useState<Item | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = tab === 'recent' ? 'scope=recent' : `scope=flagged&status=${tab}`;
      const res = await fetch(`/api/admin/post-flags?${qs}`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('admin.postReview.loadError'));
      setItems(data.items);
    } catch (e: any) {
      toast.error(e.message || t('admin.postReview.loadError'));
    } finally {
      setLoading(false);
    }
  }, [tab, toast, t]);

  useEffect(() => { load(); }, [load]);

  const act = async (postId: number, action: 'dismiss' | 'hide' | 'unhide' | 'contacted') => {
    const res = await fetch('/api/admin/post-flags', { method: 'PATCH', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ postId, action }) });
    if (!res.ok) { toast.error((await res.json().catch(() => ({}))).error || t('admin.postReview.loadError')); return false; }
    return true;
  };
  const onAct = async (postId: number, action: 'dismiss' | 'hide' | 'unhide') => { if (await act(postId, action)) { toast.success(t('admin.postReview.actions.done')); load(); } };

  const link = typeof window !== 'undefined' ? `${window.location.origin}/auth/register/business` : '';
  const name = (u: Item['author']) => `${u.firstName} ${u.lastName}`.trim() || u.email;
  const openCompose = (it: Item, kind: 'warn' | 'hidden') => { setComposeFor(it); setText(t(`admin.postReview.templates.${kind}`, { link })); };

  const send = async () => {
    if (!composeFor) return;
    if (!text.trim()) { toast.error(t('admin.postReview.compose.empty')); return; }
    setSending(true);
    try {
      const res = await fetch('/api/admin/send-message', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ userId: composeFor.author.id, text }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      await act(composeFor.postId, 'contacted');
      toast.success(t('admin.postReview.compose.sent'));
      setComposeFor(null);
      load();
    } catch (e: any) {
      toast.error(e?.message || t('admin.postReview.loadError'));
    } finally {
      setSending(false);
    }
  };

  const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm font-semibold text-neutral-800 hover:bg-neutral-50';

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-3 py-4 sm:px-6">
      <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-primary-700"><ArrowLeft className="h-4 w-4" />{t('admin.common.backToAdmin')}</Link>
      <div>
        <h1 className="text-xl font-extrabold text-neutral-900">{t('admin.postReview.title')}</h1>
        <p className="mt-1 text-sm text-neutral-600">{t('admin.postReview.subtitle')}</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${tab === k ? 'bg-primary-500 text-neutral-900' : 'bg-white text-neutral-600 border border-neutral-200'}`}>{t(`admin.postReview.tabs.${k}`)}</button>
        ))}
      </div>

      {loading ? <p className="text-sm text-neutral-500">{t('admin.common.loading')}</p> : items.length === 0 ? <p className="rounded-xl bg-white p-6 text-center text-sm text-neutral-500">{t('admin.postReview.empty')}</p> : (
        <ul className="space-y-3">
          {items.map((it) => (
            <li key={it.postId} className="rounded-2xl border border-neutral-100 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <Link href={`/profile/${it.author.id}`} className="font-extrabold text-neutral-900 hover:underline">{name(it.author)}</Link>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">{t(`admin.postReview.account.${it.author.accountType}`)}</span>
                {it.hidden && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{t('admin.postReview.hiddenBadge')}</span>}
                <span className="text-xs text-neutral-500">{it.author.email}{it.author.country ? ` · ${it.author.country}` : ''}{it.author.city ? `, ${it.author.city}` : ''}</span>
                <span className="ml-auto text-xs text-neutral-400">{formatDate(it.createdAt, { dateStyle: 'short', timeStyle: 'short' } as Intl.DateTimeFormatOptions)}</span>
              </div>
              {it.reasons.length > 0 && <div className="flex flex-wrap gap-1.5">{it.reasons.map((r) => <span key={r} className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{t(`admin.postReview.reasons.${r}`)}</span>)}</div>}
              {it.content && <p className="whitespace-pre-line break-words text-sm text-neutral-800">{it.content}</p>}
              {(it.images.length > 0 || it.videoCount > 0) && (
                <div className="flex gap-2 overflow-x-auto">
                  {it.images.map((u) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="" className="h-24 w-24 shrink-0 rounded-lg object-cover" />)}
                  {it.videoCount > 0 && <span className="self-center text-xs text-neutral-500">{t('admin.postReview.videos', { n: it.videoCount })}</span>}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openCompose(it, 'warn')} className={`${btn} !bg-primary-500 !border-primary-500`}><MessageSquare className="h-4 w-4" />{t('admin.postReview.actions.write')}</button>
                {it.hidden
                  ? <button type="button" onClick={() => onAct(it.postId, 'unhide')} className={btn}><Eye className="h-4 w-4" />{t('admin.postReview.actions.unhide')}</button>
                  : <button type="button" onClick={() => { onAct(it.postId, 'hide'); openCompose(it, 'hidden'); }} className={btn}><EyeOff className="h-4 w-4" />{t('admin.postReview.actions.hide')}</button>}
                <button type="button" onClick={() => onAct(it.postId, 'dismiss')} className={btn}><Check className="h-4 w-4" />{t('admin.postReview.actions.dismiss')}</button>
                <Link href={`/feed/${it.postId}`} className={btn}><ExternalLink className="h-4 w-4" />{t('admin.postReview.actions.openPost')}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {composeFor && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-3 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-4">
            <h2 className="text-base font-extrabold text-neutral-900">{t('admin.postReview.compose.title', { name: name(composeFor.author) })}</h2>
            <div className="flex gap-2 text-sm">
              <button type="button" onClick={() => setText(t('admin.postReview.templates.warn', { link }))} className={btn}>{t('admin.postReview.compose.tplWarn')}</button>
              <button type="button" onClick={() => setText(t('admin.postReview.templates.hidden', { link }))} className={btn}>{t('admin.postReview.compose.tplHidden')}</button>
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} placeholder={t('admin.postReview.compose.placeholder')} className="w-full rounded-xl border border-neutral-200 p-3 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setComposeFor(null)} className={btn}>{t('admin.postReview.compose.cancel')}</button>
              <button type="button" onClick={send} disabled={sending} className={`${btn} !bg-primary-500 !border-primary-500 disabled:opacity-50`}>{t('admin.postReview.compose.send')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
