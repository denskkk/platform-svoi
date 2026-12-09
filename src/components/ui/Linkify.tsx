import { Fragment } from 'react';

const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

/** Сообщение чата: ссылки становятся кликабельными (внутренние открываются в приложении, внешние — в браузере). */
export function Linkify({ text, className }: { text: string; className?: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        let internal = false;
        try { internal = typeof window !== 'undefined' && new URL(part).origin === window.location.origin; } catch { /* ignore */ }
        return (
          <a key={i} href={part} {...(internal ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
            className={className || 'underline underline-offset-2 break-all'}>{part}</a>
        );
      })}
    </>
  );
}
