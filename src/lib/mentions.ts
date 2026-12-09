/**
 * Упоминания людей в тексте: @[Имя|123].
 * Токен хранится в самом тексте поста/комментария (без миграции БД); сайт показывает его как ссылку «@Имя»,
 * а сервер по id отправляет упомянутому уведомление.
 */
export const MENTION_SOURCE = '@\\[([^\\]|\\n]{1,60})\\|(\\d{1,9})\\]';

export function mentionToken(name: string, id: number): string {
  const clean = name.replace(/[\]|\n@]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'user';
  return `@[${clean}|${id}]`;
}

/** Уникальные id упомянутых людей (не больше max — защита от спама). */
export function extractMentionIds(text: string, max = 10): number[] {
  const out: number[] = [];
  const re = new RegExp(MENTION_SOURCE, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.length < max) {
    const id = Number(m[2]);
    if (id > 0 && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Обрезка длинного текста, не разрывая токен упоминания посередине. */
export function cutText(text: string, max: number): string {
  let cut = text.slice(0, max);
  const open = cut.lastIndexOf('@[');
  if (open >= 0 && cut.indexOf(']', open) === -1) cut = cut.slice(0, open);
  return cut.trimEnd();
}

/** Обычный текст без токенов: «@Имя» (для уведомлений, push и описаний ссылок). */
export function plainMentions(text: string): string {
  return text.replace(new RegExp(MENTION_SOURCE, 'g'), '@$1');
}
