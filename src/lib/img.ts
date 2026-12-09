/**
 * Зменшені копії фото для стрічки. Оригінал на сервері до 1440 px, а екран телефона ~400 px:
 * декодування таких фото з'їдає десятки мегабайт пам'яті й гальмує/валить слабкі Android.
 * Сервер (/uploads/...?w=720) віддає кешовану WebP-копію потрібної ширини.
 */
const IMG = /^((?:https?:\/\/[^/]+)?\/uploads\/(?:avatars|logos|services|banners|misc|requests|posts|listings)\/[\w.\-]+\.(?:jpe?g|png|webp))$/i;
export const THUMB_WIDTHS = [240, 480, 720, 1080] as const;

export function thumb(url: string | null | undefined, w: (typeof THUMB_WIDTHS)[number] = 720): string {
  if (!url) return '';
  return IMG.test(url) ? `${url}?w=${w}` : url;
}
