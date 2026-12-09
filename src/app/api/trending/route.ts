/**
 * GET /api/trending — что сейчас обсуждают:
 *  - tags:   самые частые #хэштеги за 7 дней (минимум 2 поста)
 *  - posts:  «горячие» посты (лайки, комментарии, репосты, с учётом свежести)
 *  - people: на кого за 14 дней подписалось больше всего людей (кроме тех, на кого вы уже подписаны)
 * Общая часть считается раз в 5 минут и кэшируется; под конкретного человека отфильтровываются блокировки и закрытые аккаунты.
 * ?tagsOnly=1 — только теги (для строки над лентой).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthWithPermission } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { getBlockedIds } from '@/lib/blocks';
import { getPrivateAuthorIdsHiddenFrom } from '@/lib/userSettings';
import { loadViewerState, postInclude, serializePost } from '@/lib/feed';

export const dynamic = 'force-dynamic';

const TAG_RE = /#[A-Za-z0-9_À-ɏЀ-ӿ]{2,40}/g;
const TTL = 5 * 60_000;
let cache: { at: number; tags: { tag: string; count: number }[]; hot: { id: number; authorId: number }[]; fans: { id: number; n: number }[] } | null = null;

async function compute() {
  if (cache && Date.now() - cache.at < TTL) return cache;
  const since7 = new Date(Date.now() - 7 * 86400_000);
  const since14 = new Date(Date.now() - 14 * 86400_000);
  const base = { isHidden: false, isPrivate: false, clubId: null, author: { isActive: true } } as any;

  const recent = await prisma.post.findMany({
    where: { ...base, createdAt: { gte: since7 } },
    select: { id: true, authorId: true, content: true, likesCount: true, commentsCount: true, repostsCount: true, createdAt: true },
    orderBy: { id: 'desc' },
    take: 1500,
  });

  const counts = new Map<string, { tag: string; count: number }>();
  for (const p of recent as any[]) {
    const seen = new Set<string>();
    for (const m of (p.content || '').match(TAG_RE) || []) {
      const key = m.toLowerCase();
      if (seen.has(key)) continue; // один пост считается один раз
      seen.add(key);
      const cur = counts.get(key);
      if (cur) cur.count++; else counts.set(key, { tag: m, count: 1 });
    }
  }
  const tags = Array.from(counts.values()).filter((x) => x.count >= 2).sort((a, b) => b.count - a.count).slice(0, 20);

  const now = Date.now();
  const hot = (recent as any[])
    .map((p) => {
      const ageH = (now - +new Date(p.createdAt)) / 3600_000;
      const score = (p.likesCount * 2 + p.commentsCount * 3 + p.repostsCount * 4) / Math.pow(ageH + 6, 1.2);
      return { id: p.id as number, authorId: p.authorId as number, score, hasSignal: p.likesCount + p.commentsCount + p.repostsCount > 0 };
    })
    .filter((p) => p.hasSignal)
    .sort((a, b) => b.score - a.score)
    .slice(0, 60)
    .map((p) => ({ id: p.id, authorId: p.authorId }));

  const fans = (await prisma.follow.groupBy({ by: ['followingId'], where: { createdAt: { gte: since14 } }, _count: { followingId: true }, orderBy: { _count: { followingId: 'desc' } }, take: 30 }))
    .map((r: any) => ({ id: r.followingId as number, n: r._count.followingId as number }));

  cache = { at: Date.now(), tags, hot, fans };
  return cache;
}

export async function GET(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'VIEW_FEED');
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    const tagsOnly = new URL(request.url).searchParams.get('tagsOnly') === '1';
    const c = await compute();
    if (tagsOnly) return NextResponse.json({ tags: c.tags.slice(0, 12) });

    const hidden = new Set<number>([...(await getBlockedIds(userId)), ...(await getPrivateAuthorIdsHiddenFrom(userId))]);
    const hotIds = c.hot.filter((h) => !hidden.has(h.authorId)).slice(0, 12).map((h) => h.id);
    const rows = hotIds.length ? await prisma.post.findMany({ where: { id: { in: hotIds } }, include: postInclude }) : [];
    const order = new Map(hotIds.map((id, i) => [id, i]));
    rows.sort((a: any, b: any) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    const state = await loadViewerState(userId, rows.map((p: any) => p.id), Array.from(new Set(rows.map((p: any) => p.authorId))));

    const mine = await prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } });
    const followed = new Set<number>(mine.map((f: any) => f.followingId));
    const peopleIds = c.fans.filter((f) => f.id !== userId && !followed.has(f.id) && !hidden.has(f.id)).slice(0, 8).map((f) => f.id);
    const users = peopleIds.length
      ? await prisma.user.findMany({
          where: { id: { in: peopleIds }, isActive: true },
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, city: true, isVerified: true, businessInfo: { select: { companyName: true, logoUrl: true } } },
        })
      : [];
    const people = peopleIds
      .map((id) => users.find((u: any) => u.id === id))
      .filter(Boolean)
      .map((u: any) => ({ id: u.id, name: u.businessInfo?.companyName || `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim(), avatarUrl: u.businessInfo?.logoUrl || u.avatarUrl || null, city: u.city || null, isVerified: !!u.isVerified }));

    return NextResponse.json({ tags: c.tags, posts: rows.map((p: any) => serializePost(p, state)), people });
  } catch (error) {
    console.error('Trending error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
