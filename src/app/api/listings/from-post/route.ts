/**
 * POST /api/listings/from-post { postId } — «взять пост из кабинета» в проект.
 * Готовит заготовку объявления из СВОЕГО поста: название, описание, город, контакты и копии картинок
 * (в /uploads/listings, чтобы удаление объявления не удаляло картинки поста). Само объявление создаёт обычная форма
 * (с проверкой полей проекта и модерацией).
 */

import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { mkdir } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { requireAuthWithPermission } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { checkRateLimit } from '@/lib/rateLimit';
import { LISTING_LIMITS } from '@/lib/listingFields';
import { plainMentions } from '@/lib/mentions';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'CREATE_LISTING');
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    if (!checkRateLimit(`listing:from-post:${userId}`, { interval: 60 * 60 * 1000, maxRequests: 30 }).allowed) {
      return NextResponse.json({ error: t('api.common.tooManyRequests') }, { status: 429 });
    }
    const body = await request.json().catch(() => ({}));
    const postId = Number(body?.postId);
    if (!Number.isInteger(postId) || postId <= 0) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });

    const post = await prisma.post.findFirst({
      where: { id: postId, authorId: userId, isHidden: false },
      select: { content: true, images: { orderBy: { position: 'asc' }, take: LISTING_LIMITS.maxImages, select: { url: true } } },
    });
    if (!post) return NextResponse.json({ error: t('api.listings.notFound') }, { status: 404 });

    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, phone: true, city: true, accountType: true, businessInfo: { select: { companyName: true, city: true, phone: true } } },
    });

    // Картинки поста -> копии в /uploads/listings (webp), только свои файлы платформы
    const root = process.env.UPLOADS_DIR || path.join(process.cwd(), 'public', 'uploads');
    await mkdir(path.join(root, 'listings'), { recursive: true });
    const images: string[] = [];
    for (const img of post.images as { url: string }[]) {
      const m = /^\/uploads\/posts\/([A-Za-z0-9._-]+\.(?:jpe?g|png|webp))$/i.exec(img.url);
      if (!m) continue;
      try {
        const name = `${randomUUID()}.webp`;
        await sharp(path.join(root, 'posts', m[1])).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(root, 'listings', name));
        images.push(`/uploads/listings/${name}`);
      } catch { /* битую картинку пропускаем */ }
    }

    const text = plainMentions(post.content || '').trim();
    const firstLine = (text.split('\n').find((l) => l.trim()) || '').trim();
    const biz = me?.accountType === 'business' ? me.businessInfo : null;
    return NextResponse.json({
      prefill: {
        title: firstLine.slice(0, 150),
        description: text,
        city: biz?.city || me?.city || '',
        // Контакт в объявлении: у бизнеса — название бизнеса, а не имя человека
        contactName: biz?.companyName || me?.firstName || '',
        phone: biz?.phone || me?.phone || '',
        images,
      },
    });
  } catch (error) {
    console.error('Listing from post error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
