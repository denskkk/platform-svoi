/** GET /api/stories/:id/viewers — кто смотрел историю (и какой эмодзи поставил). Только автору истории. */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { parseId } from '@/lib/feed';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    const id = parseId(params.id);
    const story = id ? await prisma.story.findFirst({ where: { id, ownerId: userId }, select: { id: true } }) : null;
    if (!story) return NextResponse.json({ error: t('api.stories.notFound') }, { status: 404 });

    const views = await prisma.storyView.findMany({
      where: { storyId: story.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { createdAt: true, user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, businessInfo: { select: { companyName: true, logoUrl: true } } } } },
    });
    // Реакции живут в уведомлениях (story_reaction): берём последнюю от каждого человека
    const reacts = await prisma.notification.findMany({
      where: { userId, type: 'story_reaction', relatedEntityType: 'story', relatedEntityId: story.id },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: { relatedUserId: true, message: true },
    });
    const emojiBy = new Map<number, string>();
    for (const r of reacts) if (r.relatedUserId && r.message && !emojiBy.has(r.relatedUserId)) emojiBy.set(r.relatedUserId, r.message);

    return NextResponse.json({
      viewers: views.map((v: any) => ({
        id: v.user.id,
        name: v.user.businessInfo?.companyName || `${v.user.firstName ?? ''} ${v.user.lastName ?? ''}`.trim(),
        avatarUrl: v.user.businessInfo?.logoUrl || v.user.avatarUrl || null,
        at: v.createdAt,
        emoji: emojiBy.get(v.user.id) || null,
      })),
    });
  } catch (error) {
    console.error('Story viewers error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
