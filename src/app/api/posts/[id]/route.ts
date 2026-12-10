/**
 * GET    /api/posts/:id — один допис
 * PATCH  /api/posts/:id { content } або { isPrivate } — змінити текст або закрити/відкрити допис (лише автор)
 * DELETE /api/posts/:id — видалити допис (автор або адміністратор)
 */

import { getClubAccess } from '@/lib/clubAccess';
import { getPrivateAuthorIdsHiddenFrom } from '@/lib/userSettings';
import { NextRequest, NextResponse } from 'next/server';
import { removeVideoFiles } from '@/lib/videos';
import { prisma } from '@/lib/prisma';
import { requireAuth, requireAuthWithPermission } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { isBlockedBetween } from '@/lib/blocks';
import { FEED_LIMITS, loadViewerState, parseId, postInclude, removePostImageFiles, serializePost } from '@/lib/feed';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'VIEW_FEED');
    if (auth.error) {
      // Гість за посиланням з іншої соцмережі: показуємо лише публічний допис (не закритий, не зі спільноти, автор не приватний)
      if (auth.error.status !== 401) return auth.error;
      const gid = parseId(params.id);
      const hiddenFromGuest = await getPrivateAuthorIdsHiddenFrom(0);
      const pub = gid
        ? await prisma.post.findFirst({
            where: { id: gid, isHidden: false, isPrivate: false, clubId: null, author: { isActive: true }, ...(hiddenFromGuest.length ? { authorId: { notIn: hiddenFromGuest } } : {}) },
            include: postInclude,
          })
        : null;
      if (!pub) return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
      const empty = { userId: 0, liked: new Set<number>(), following: new Set<number>(), saved: new Set<number>(), reactions: new Map<number, string>() };
      return NextResponse.json({ post: serializePost(pub as any, empty as any) });
    }
    const userId = Number(auth.user.userId);

    const postId = parseId(params.id);
    const post = postId
      ? await prisma.post.findFirst({ where: { id: postId, isHidden: false, author: { isActive: true } }, include: postInclude })
      : null;
    if (post?.clubId && !(await getClubAccess(post.clubId, userId))?.canSee) {
      return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
    }
    if (post && (post as any).isPrivate && post.authorId !== userId) {
      return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
    }
    if (!post || (await isBlockedBetween(userId, post.authorId)) || (post.authorId !== userId && (await getPrivateAuthorIdsHiddenFrom(userId)).includes(post.authorId))) {
      return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
    }

    const state = await loadViewerState(userId, [post.id], [post.authorId]);
    return NextResponse.json({ post: serializePost(post, state) });
  } catch (error) {
    console.error('Get post error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'CREATE_POST');
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);

    const postId = parseId(params.id);
    const existing = postId
      ? await prisma.post.findUnique({ where: { id: postId }, select: { authorId: true, images: { select: { id: true } }, videos: { select: { id: true } } } })
      : null;
    if (!postId || !existing) return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });
    if (existing.authorId !== userId) return NextResponse.json({ error: t('api.feed.forbidden') }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    // Закрити / відкрити допис (замок у профілі): змінюється лише видимість, текст не чіпаємо
    if (typeof body?.isPrivate === 'boolean' && body?.content === undefined) {
      const updated = await prisma.post.update({ where: { id: postId }, data: { isPrivate: body.isPrivate }, include: postInclude });
      const st = await loadViewerState(userId, [updated.id], [userId]);
      return NextResponse.json({ success: true, post: serializePost(updated, st) });
    }
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    if (!content && existing.images.length === 0 && existing.videos.length === 0) {
      return NextResponse.json({ error: t('api.feed.emptyPost') }, { status: 400 });
    }
    if (content.length > FEED_LIMITS.postMaxLength) {
      return NextResponse.json({ error: t('api.feed.postTooLong', { max: FEED_LIMITS.postMaxLength }) }, { status: 400 });
    }

    const post = await prisma.post.update({ where: { id: postId }, data: { content }, include: postInclude });
    const state = await loadViewerState(userId, [post.id], [userId]);
    return NextResponse.json({ success: true, post: serializePost(post, state) });
  } catch (error) {
    console.error('Update post error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);

    const postId = parseId(params.id);
    if (!postId) return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });

    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true, repostOfId: true, images: { select: { url: true } }, videos: { select: { rawName: true, url: true, posterUrl: true } } },
    });
    if (!post) return NextResponse.json({ error: t('api.feed.postNotFound') }, { status: 404 });

    if (post.authorId !== userId) {
      const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
      if (!me?.isAdmin) return NextResponse.json({ error: t('api.feed.forbidden') }, { status: 403 });
    }

    await prisma.post.delete({ where: { id: postId } });
    if (post.repostOfId) await prisma.post.updateMany({ where: { id: post.repostOfId, repostsCount: { gt: 0 } }, data: { repostsCount: { decrement: 1 } } }).catch(() => undefined);
    await removePostImageFiles(post.images.map((i: any) => i.url));
    for (const v of post.videos) await removeVideoFiles(v);
    return NextResponse.json({ success: true, message: t('api.feed.postDeleted') });
  } catch (error) {
    console.error('Delete post error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
