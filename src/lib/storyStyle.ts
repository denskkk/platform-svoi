/** Спільні налаштування історій (клієнт і сервер): фони текстових історій, тривалість фото, перевірка кнопки-посилання. */

export const STORY_BGS: Record<string, string> = {
  sunset: 'linear-gradient(160deg,#f97316,#db2777)',
  ocean: 'linear-gradient(160deg,#0ea5e9,#4f46e5)',
  forest: 'linear-gradient(160deg,#16a34a,#065f46)',
  berry: 'linear-gradient(160deg,#a21caf,#4c1d95)',
  night: 'linear-gradient(160deg,#1e293b,#020617)',
  gold: 'linear-gradient(160deg,#facc15,#d97706)',
};
export const STORY_BG_IDS = Object.keys(STORY_BGS);
export const STORY_DURATIONS = [5, 10, 15] as const;
export const STORY_TEXT_MAX = 200;
export const STORY_LINK_LABEL_MAX = 40;

/** Посилання для кнопки: лише https://… або внутрішній шлях /… (без javascript: та інших схем). */
export function cleanStoryLink(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim();
  if (!v || v.length > 255 || /\s/.test(v)) return null;
  if (v.startsWith('/') && !v.startsWith('//') && !v.includes('\\')) return v;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? v : null;
  } catch { return null; }
}
