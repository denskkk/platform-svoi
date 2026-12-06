/**
 * /.well-known/assetlinks.json (через rewrite у next.config.js) — app links для Android.
 * Відбиток ключа завантаження зашито в appLinks.ts; ANDROID_CERT_SHA256 (через кому) додає ключ підпису Play (Play Console → Цілісність застосунку).
 */
import { NextResponse } from 'next/server';
import { ANDROID_PACKAGE, DEFAULT_ANDROID_CERT_SHA256 } from '@/lib/appLinks';

export const dynamic = 'force-dynamic';

export async function GET() {
  const extra = (process.env.ANDROID_CERT_SHA256 || '').split(',').map((s) => s.trim().toUpperCase());
  const prints = Array.from(new Set([...DEFAULT_ANDROID_CERT_SHA256, ...extra])).filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  if (!prints.length) return new NextResponse('Not configured', { status: 404 });
  const body = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: prints } }];
  return new NextResponse(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } });
}
