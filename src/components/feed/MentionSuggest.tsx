'use client';

import { useEffect, useRef, useState } from 'react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { mentionToken } from '@/lib/mentions';
import { authHeaders } from '@/lib/feedClient';

interface Person { id: number; name: string; avatarUrl: string | null; hint: string }

/**
 * Підказки людей, коли в полі набирають «@ім'я». Підключається до будь-якого textarea:
 * <MentionSuggest textareaRef={ref} value={text} onChange={setText} />
 * Вибір підставляє токен @[Ім'я|id] (його сайт показує як посилання на профіль).
 */
export function MentionSuggest({ textareaRef, value, onChange }: { textareaRef: React.RefObject<HTMLTextAreaElement>; value: string; onChange: (v: string) => void }) {
  const [query, setQuery] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const tokenStart = useRef(0);
  const seq = useRef(0);

  // Где стоит курсор: ищем «@слово» прямо перед ним
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const check = () => {
      const pos = ta.selectionStart ?? ta.value.length;
      const m = /(^|\s)@([^\s@[\]|]{1,30})$/.exec(ta.value.slice(0, pos));
      if (m) { tokenStart.current = pos - m[2].length - 1; setQuery(m[2]); } else setQuery(null);
    };
    ta.addEventListener('input', check);
    ta.addEventListener('keyup', check);
    ta.addEventListener('click', check);
    ta.addEventListener('blur', () => setTimeout(() => setQuery(null), 200));
    return () => { ta.removeEventListener('input', check); ta.removeEventListener('keyup', check); ta.removeEventListener('click', check); };
  }, [textareaRef]);

  useEffect(() => {
    if (!query || query.length < 2) { setPeople([]); return; }
    const my = ++seq.current;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users?q=${encodeURIComponent(query)}&limit=6`, { credentials: 'include', headers: authHeaders() });
        const data = await res.json().catch(() => ({}));
        if (my !== seq.current || !Array.isArray(data.users)) return;
        setPeople(data.users.map((u: any) => ({
          id: u.id,
          name: (u.businessInfo?.companyName || `${u.firstName || ''} ${u.lastName || ''}`).trim(),
          avatarUrl: u.avatarUrl || u.businessInfo?.logoUrl || null,
          hint: u.city || u.profession || '',
        })).filter((p: Person) => p.name));
      } catch { /* подсказки не критичны */ }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  if (!query || people.length === 0) return null;

  const pick = (p: Person) => {
    const ta = textareaRef.current;
    const pos = ta?.selectionStart ?? value.length;
    const token = `${mentionToken(p.name, p.id)} `;
    const next = value.slice(0, tokenStart.current) + token + value.slice(pos);
    onChange(next);
    setQuery(null);
    setTimeout(() => { if (ta) { ta.focus(); const c = tokenStart.current + token.length; ta.setSelectionRange(c, c); } }, 0);
  };

  return (
    <ul role="listbox" className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-lg">
      {people.map((p) => (
        <li key={p.id}>
          <button type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}
            className="flex w-full min-w-0 items-center gap-2.5 px-3 py-2 text-left hover:bg-neutral-50 active:bg-neutral-100">
            <UserAvatar src={p.avatarUrl} alt={p.name} fallbackName={p.name} className="h-8 w-8 shrink-0 rounded-full" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-neutral-900">{p.name}</span>
              {p.hint && <span className="block truncate text-xs text-neutral-500">{p.hint}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
