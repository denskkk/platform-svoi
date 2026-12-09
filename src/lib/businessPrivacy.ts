/**
 * Приватность бизнес-аккаунтов.
 * Публично виден только образный профиль: витринное название («Рекрутер», «Автомийка»), вид деятельности, город,
 * описание, фото и график. Телефон, Viber и Telegram тоже закрыты: связь идёт внутри платформы (сообщения, заявки). Всё, по чему бизнес можно найти вне платформы (юр. название, ФОП/ТОВ/иностранная форма,
 * регистрационный номер, ФИО представителя, e-mail, официальные сайты, соцсети, внешние отзывы), видят только
 * владелец и персонал, чтобы клиенты общались, записывались и покупали внутри платформы.
 */
import type { NextRequest } from 'next/server';
import { getAuthCookie } from '@/lib/cookies';
import { getTokenFromHeader, verifyToken } from '@/lib/auth';
import { getAdminAccess } from '@/lib/adminAccess';

/** Поля BusinessInfo только для владельца и персонала. */
export const BUSINESS_INTERNAL_FIELDS = [
  'companyCode', 'representativeName', 'position', 'companyType', 'fopGroup', 'legalName', 'legalForm',
  'email', 'website', 'socialLinks', 'externalReviews', 'phone', 'viber', 'telegram',
] as const;

/** Кто смотрит: id (0 — гость) и может ли видеть внутренние данные этого владельца. */
export async function getViewerAccess(request: NextRequest, ownerId: number): Promise<{ viewerId: number; internal: boolean }> {
  let viewerId = 0;
  try {
    const tk = getAuthCookie(request) || getTokenFromHeader(request.headers.get('authorization') || '') || undefined;
    const payload = tk ? verifyToken(tk) : null;
    viewerId = payload ? Number(payload.userId) : 0;
  } catch { viewerId = 0; }
  if (viewerId && viewerId === ownerId) return { viewerId, internal: true };
  if (viewerId) {
    const access = await getAdminAccess(viewerId).catch(() => null);
    if (access && (access.isAdmin || access.role)) return { viewerId, internal: true };
  }
  return { viewerId, internal: false };
}

/** Видео-презентация: свой файл платформы оставляем, внешнюю ссылку (YouTube и т.п.) убираем. */
function safeVideo(url: unknown): string | null {
  return typeof url === 'string' && url.startsWith('/uploads/') ? url : null;
}

/** Копия BusinessInfo без внутренних данных (для всех, кроме владельца и персонала). */
export function redactBusinessInfo<T extends Record<string, any> | null | undefined>(bi: T): T {
  if (!bi) return bi;
  const out: Record<string, any> = { ...bi };
  for (const k of BUSINESS_INTERNAL_FIELDS) {
    if (k in out) out[k] = k === 'socialLinks' || k === 'externalReviews' ? {} : null;
  }
  if ('videoUrl' in out) out.videoUrl = safeVideo(out.videoUrl);
  return out as T;
}

/** Для бизнес-аккаунта вместо ФИО человека показываем витринное название. */
export function maskBusinessPerson<T extends Record<string, any>>(user: T): T {
  const name = user?.businessInfo?.companyName;
  if (!name || user.accountType !== 'business') return user;
  return { ...user, firstName: name, middleName: null, lastName: '' };
}
