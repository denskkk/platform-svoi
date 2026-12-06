/**
 * Проверка постов с личных аккаунтов, похожих на рекламу бизнеса (реклама разрешена только с бизнес-аккаунта).
 * GET   ?scope=flagged|recent&status=new|contacted|hidden|dismissed
 * PATCH { postId, action: 'dismiss' | 'hide' | 'unhide' | 'contacted' }
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasAdminPermission } from '@/lib/adminAccess';
import { withAuth } from '@/lib/authMiddleware';
import { getApiT } from '@/i18n/server';

export const dynamic = 'force-dynamic';

const STATUSES = ['new', 'contacted', 'hidden', 'dismissed'];
const authorSelect = { id: true, firstName: true, lastName: true, email: true, accountType: true, isActive: true, avatarUrl: true, city: true, country: true } as const;

function shape(p: any, flag: any) {
  return {
    postId: p.id,
    flagId: flag?.id ?? null,
    status: flag?.status ?? 'none',
    reasons: flag?.reasons ? String(flag.reasons).split(',').filter(Boolean) : [],
    hidden: !!p.isHidden,
    createdAt: p.createdAt,
    content: String(p.content || '').slice(0, 700),
    images: (p.images || []).map((i: any) => i.url),
    videoCount: p._count?.videos ?? 0,
    author: p.author,
  };
}

async function listHandler(request: NextRequest) {
  const t = getApiT(request);
  try {
    const me = Number((request as any).user?.userId);
    if (!(await hasAdminPermission(me, 'reports.handle'))) return NextResponse.json({ error: t('api.common.adminOnly') }, { status: 403 });
    const sp = new URL(request.url).searchParams;
    const include = { author: { select: authorSelect }, images: { take: 3, orderBy: { id: 'asc' as const }, select: { url: true } }, _count: { select: { videos: true } } };

    if (sp.get('scope') === 'recent') {
      // Последние посты с личных (небизнес) аккаунтов: админ видит всё и сам решает
      const posts = await prisma.post.findMany({
        where: { author: { accountType: { not: 'business' }, isAdmin: false }, clubId: null },
        orderBy: { id: 'desc' }, take: 60, include: { ...include, flag: true },
      });
      return NextResponse.json({ success: true, items: posts.map((p: any) => shape(p, p.flag)) });
    }

    const status = sp.get('status') || 'new';
    const flags = await prisma.postFlag.findMany({
      where: STATUSES.includes(status) ? { status } : {},
      orderBy: { createdAt: 'desc' }, take: 100,
      include: { post: { include } },
    });
    return NextResponse.json({ success: true, items: flags.filter((f: any) => f.post).map((f: any) => shape(f.post, f)) });
  } catch (error) {
    // Таблицы post_flags ещё нет (миграция не применена): показываем пустой список, а не ошибку
    if ((error as any)?.code === 'P2021') return NextResponse.json({ success: true, items: [], setupNeeded: true });
    console.error('Admin post-flags list error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

async function updateHandler(request: NextRequest) {
  const t = getApiT(request);
  try {
    const me = Number((request as any).user?.userId);
    if (!(await hasAdminPermission(me, 'reports.handle'))) return NextResponse.json({ error: t('api.common.adminOnly') }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    const postId = Number(body?.postId);
    const action = String(body?.action || '');
    if (!Number.isInteger(postId) || !['dismiss', 'hide', 'unhide', 'contacted'].includes(action)) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true } });
    if (!post) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 404 });

    const status = action === 'dismiss' ? 'dismissed' : action === 'hide' ? 'hidden' : action === 'contacted' ? 'contacted' : 'new';
    await prisma.postFlag.upsert({ where: { postId }, update: { status }, create: { postId, authorId: post.authorId, status, reasons: 'manual' } });
    if (action === 'hide') await prisma.post.update({ where: { id: postId }, data: { isHidden: true } });
    if (action === 'unhide') await prisma.post.update({ where: { id: postId }, data: { isHidden: false } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin post-flags update error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function GET(request: NextRequest) { return withAuth(request, listHandler); }
export async function PATCH(request: NextRequest) { return withAuth(request, updateHandler); }
