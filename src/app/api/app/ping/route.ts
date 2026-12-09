/**
 * POST /api/app/ping — застосунок раз на добу повідомляє про свою збірку (версія, кількість нативних модулів, модель, WebView).
 * Нічого не зберігається в БД: рядок `[app-ping] {...}` потрапляє в `pm2 logs sviy`, щоб бачити, які збірки реально стоять у людей.
 */
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 60) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[^\w .,:+\-/()]/g, '').slice(0, n) : undefined);

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`app-ping:${ip}`, { interval: 60 * 60 * 1000, maxRequests: 20 }).allowed) return NextResponse.json({ ok: true });
  try {
    const b = await request.json();
    const out = {
      uid: Number.isInteger(b?.uid) ? b.uid : undefined,
      platform: s(b?.platform, 10), version: s(b?.version, 20), build: s(b?.build, 20),
      plugins: Number.isInteger(b?.plugins) ? b.plugins : undefined, push: b?.push === true, lite: b?.lite === true, crashes: Number.isInteger(b?.crashes) ? b.crashes : undefined,
      model: s(b?.model), maker: s(b?.maker, 30), os: s(b?.os, 20), webview: s(b?.webview, 30), mem: s(b?.mem, 6), cores: s(b?.cores, 4),
    };
    console.log('[app-ping]', JSON.stringify(out));
  } catch { /* ignore */ }
  return NextResponse.json({ ok: true });
}
