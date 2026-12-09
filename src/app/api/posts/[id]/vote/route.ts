/**
 * POST /api/posts/:id/vote { optionId } — проголосувати в опитуванні допису (один голос, змінити не можна).
 * Відповідь: { poll } з оновленими підрахунками.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthWithPermission } from '@/lib/api-middleware';
import { checkRateLimit } from '@/lib/rateLimit';
import { getApiT } from '@/i18n/server';
import { loadPolls, parseId } from '@/lib/feed';
import { isBlockedBetween } from '@/lib/blocks';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'INTERACT_POST');
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    if (!checkRateLimit(`post:vote:${userId}`, { interval: 60 * 1000, maxRequests: 60 }).allowed) {
      return NextResponse.json({ error: t('api.feed.tooManyActions') }, { status: 429 });
    }

    const postId = parseId(params.id);
    const body = await request.json().catch(() => ({}));
    const optionId = parseId(body?.optionId);
    const post = postId ? await prisma.post.findFirst({ where: { id: postId, isHidden: false }, select: { id: true, authorId: true, isPrivate: true, poll: { select: { id: true } } } }) : null;
    if (!postId || !post || !post.poll) return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
    if (post.isPrivate && post.authorId !== userId) return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
    if (await isBlockedBetween(userId, post.authorId)) return NextResponse.json({ error: t('api.feed.blocked') }, { status: 403 });

    const option = optionId ? await prisma.postPollOption.findFirst({ where: { id: optionId, pollId: post.poll.id }, select: { id: true } }) : null;
    if (!option) return NextResponse.json({ error: t('api.feed.pollInvalid') }, { status: 400 });

    // Повторний голос тихо ігнорується (унікальний ключ poll+user)
    await prisma.postPollVote.create({ data: { pollId: post.poll.id, optionId: option.id, userId } }).catch(() => null);

    const polls = await loadPolls(userId, [postId]);
    return NextResponse.json({ poll: polls.get(postId) ?? null });
  } catch (error) {
    console.error('Poll vote error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
