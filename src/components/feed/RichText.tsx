import Link from 'next/link';
import { Fragment } from 'react';
import { MENTION_SOURCE } from '@/lib/mentions';

const TAG_SOURCE = '#[A-Za-z0-9_\\u00C0-\\u024F\\u0400-\\u04FF]{2,40}';

/** Текст допису: хештеги (#слово) ведуть на сторінку тегу, згадки (@Ім'я) — у профіль людини. */
export function RichText({ text }: { text: string }) {
  const re = new RegExp(`${MENTION_SOURCE}|(${TAG_SOURCE})`, 'g');
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(<Fragment key={i++}>{text.slice(last, m.index)}</Fragment>);
    if (m[3]) {
      nodes.push(<Link key={i++} href={`/search?q=${encodeURIComponent(m[3])}&type=posts`} className="text-primary-600 hover:underline">{m[3]}</Link>);
    } else {
      nodes.push(<Link key={i++} href={`/profile/${m[2]}`} className="font-semibold text-primary-600 hover:underline">@{m[1]}</Link>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(<Fragment key={i++}>{text.slice(last)}</Fragment>);
  return <>{nodes}</>;
}
