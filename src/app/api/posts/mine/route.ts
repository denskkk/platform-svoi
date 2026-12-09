/** GET /api/posts/mine — мои последние посты (для «взять пост из кабинета» при создании объявления в проекте). */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { plainMentions } from '@/lib/mentions';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    const rows = await prisma.post.findMany({
      where: { authorId: userId, isHidden: false, clubId: null },
      orderBy: { id: 'desc' },
      take: 30,
      select: { id: true, content: true, createdAt: true, images: { orderBy: { position: 'asc' }, take: 6, select: { url: true } } },
    });
    return NextResponse.json({
      posts: rows
        .filter((p: any) => (p.content || '').trim() || p.images.length)
        .map((p: any) => ({ id: p.id, text: plainMentions(p.content || '').slice(0, 220), images: p.images.map((i: any) => i.url), createdAt: p.createdAt })),
    });
  } catch (error) {
    console.error('My posts error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
