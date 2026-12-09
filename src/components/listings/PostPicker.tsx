'use client';

import { useEffect, useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { authHeaders, jsonHeaders } from '@/lib/feedClient';
import { thumb } from '@/lib/img';

export interface PostPrefill { title: string; description: string; city: string; contactName: string; phone: string; images: string[] }
interface MyPost { id: number; text: string; images: string[] }

/** «Взяти з моїх дописів»: підставляє текст, фото й контакти допису в форму оголошення проєкту. */
export function PostPicker({ onPick }: { onPick: (p: PostPrefill) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState<MyPost[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    if (!open || posts) return;
    fetch('/api/posts/mine', { credentials: 'include', headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .then((d) => setPosts(Array.isArray(d.posts) ? d.posts : []))
      .catch(() => setPosts([]));
  }, [open, posts]);

  const pick = async (id: number) => {
    if (busy) return;
    setBusy(id);
    try {
      const res = await fetch('/api/listings/from-post', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ postId: id }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.prefill) throw new Error(json.error);
      onPick(json.prefill);
      setOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      toast.error(e?.message || t('feed.toast.actionFailed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-3">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-2 text-left text-sm font-semibold text-primary-800">
        <FileText className="h-4 w-4 shrink-0" /> <span className="min-w-0 flex-1">{t('listings.fromPost.title')}</span>
        <span className="text-xs font-normal text-primary-700">{open ? t('listings.fromPost.hide') : t('listings.fromPost.show')}</span>
      </button>
      {open && (
        <div className="mt-3">
          <p className="mb-2 text-xs text-neutral-600">{t('listings.fromPost.hint')}</p>
          {posts === null && <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-neutral-400" /></div>}
          {posts !== null && posts.length === 0 && <p className="py-3 text-center text-sm text-neutral-500">{t('listings.fromPost.empty')}</p>}
          <ul className="max-h-72 space-y-2 overflow-y-auto">
            {(posts || []).map((p) => (
              <li key={p.id}>
                <button type="button" disabled={busy !== null} onClick={() => pick(p.id)} className="flex w-full min-w-0 items-center gap-3 rounded-xl bg-white p-2 text-left shadow-sm hover:bg-neutral-50 disabled:opacity-60">
                  {p.images[0]
                    ? <img src={thumb(p.images[0], 240)} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400"><FileText className="h-5 w-5" /></span>}
                  <span className="line-clamp-3 min-w-0 flex-1 break-words text-sm text-neutral-800">{p.text || t('listings.fromPost.noText')}</span>
                  {busy === p.id ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <span className="shrink-0 text-xs font-semibold text-primary-700">{t('listings.fromPost.use')}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
