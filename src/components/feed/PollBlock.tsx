'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { authHeaders, jsonHeaders, type FeedPost } from '@/lib/feedClient';

type Poll = NonNullable<FeedPost['poll']>;

/** Опитування в дописі: до голосу — кнопки, після — відсотки (свій вибір виділено). */
export function PollBlock({ postId, poll, canVote, isOwn, onChange }: { postId: number; poll: Poll; canVote: boolean; isOwn: boolean; onChange: (p: Poll) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const showResults = poll.myOptionId !== null || isOwn || !canVote;

  const vote = async (optionId: number) => {
    if (busy || !canVote) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/posts/${postId}/vote`, { method: 'POST', credentials: 'include', headers: { ...jsonHeaders(), ...authHeaders() }, body: JSON.stringify({ optionId }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.poll) throw new Error(data.error);
      onChange(data.poll);
    } catch (e: any) {
      toast.error(e?.message || t('feed.toast.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-4 mt-3 space-y-2" role="group" aria-label={t('feed.poll.label')}>
      {poll.options.map((o) => {
        const pct = poll.total ? Math.round((o.votes / poll.total) * 100) : 0;
        const mine = poll.myOptionId === o.id;
        return showResults ? (
          <div key={o.id} className={`relative overflow-hidden rounded-xl border px-3 py-2 text-sm ${mine ? 'border-primary-400' : 'border-neutral-200'}`}>
            <span className={`absolute inset-y-0 left-0 ${mine ? 'bg-primary-100' : 'bg-neutral-100'}`} style={{ width: `${pct}%` }} aria-hidden />
            <span className="relative flex min-w-0 items-center justify-between gap-2">
              <span className={`min-w-0 break-words ${mine ? 'font-semibold' : ''}`}>{o.text}</span>
              <span className="shrink-0 font-semibold tabular-nums">{pct}%</span>
            </span>
          </div>
        ) : (
          <button key={o.id} type="button" disabled={busy} onClick={() => vote(o.id)} className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60 break-words">{o.text}</button>
        );
      })}
      <p className="text-xs text-neutral-500">{t('feed.poll.votes', { count: poll.total })}</p>
    </div>
  );
}
