/** POST /api/stories/:id/react { emoji } — реакція на історію: лише сповіщення автору (без повідомлення в чат), як у TikTok/Instagram. */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { parseId } from '@/lib/feed';
import { checkRateLimit } from '@/lib/rateLimit';
import { notifyFeed } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const ALLOWED = ['❤️', '🔥', '😂', '😮', '😢', '👏', '👍'];

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    if (!checkRateLimit(`story-react:${userId}`, { interval: 60 * 1000, maxRequests: 60 }).allowed) {
      return NextResponse.json({ error: t('api.common.tooManyRequests') }, { status: 429 });
    }
    const id = parseId(params.id);
    const body = await request.json().catch(() => ({}));
    const emoji = typeof body?.emoji === 'string' ? body.emoji : '';
    if (!ALLOWED.includes(emoji)) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    const story = id ? await prisma.story.findFirst({ where: { id, expiresAt: { gt: new Date() } }, select: { id: true, ownerId: true } }) : null;
    if (!story) return NextResponse.json({ error: t('api.stories.notFound') }, { status: 404 });
    if (story.ownerId === userId) return NextResponse.json({ success: true });
    await notifyFeed({ type: 'story_reaction', recipientId: story.ownerId, actorId: userId, message: emoji, entityType: 'story', entityId: story.id });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Story react error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
