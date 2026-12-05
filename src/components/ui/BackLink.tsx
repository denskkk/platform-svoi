'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps, MouseEvent } from 'react';
import { canGoBack } from '@/lib/nav';

/**
 * Ссылка «Назад»: возвращает туда, откуда человек пришёл (профиль, поиск, чат…).
 * Если истории нет (открыли по прямой ссылке), ведёт на запасной адрес `href`.
 */
export function BackLink({ href, onClick, ...rest }: ComponentProps<typeof Link>) {
  const router = useRouter();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (canGoBack()) { e.preventDefault(); router.back(); }
  };
  return <Link href={href} onClick={handle} {...rest} />;
}
