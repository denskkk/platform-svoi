/**
 * GET /uploads/<dir>/<file>  (через rewrite -> /api/uploads/...)
 * Віддає зображення, завантажені користувачами після збірки застосунку.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createReadStream } from 'fs';
import { mkdir, readFile, rename, stat } from 'fs/promises';
import { Readable } from 'stream';
import path from 'path';
import sharp from 'sharp';

export const dynamic = 'force-dynamic';

const ALLOWED_DIRS = new Set(['avatars', 'logos', 'services', 'banners', 'misc', 'requests', 'posts', 'listings', 'videos']);
const MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
};

const THUMB_W = new Set([240, 480, 720, 1080]);
const THUMB_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const thumbJobs = new Map<string, Promise<boolean>>();

/** Зменшена WebP-копія, кешується на диску (.thumbs/<ширина>/<папка>/<файл>.webp). true — файл готовий. */
function makeThumb(src: string, dst: string, w: number): Promise<boolean> {
  const running = thumbJobs.get(dst);
  if (running) return running;
  const job = (async () => {
    try {
      await mkdir(path.dirname(dst), { recursive: true });
      await sharp(src, { failOn: 'none' }).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(dst + '.tmp');
      await rename(dst + '.tmp', dst);
      return true;
    } catch { return false; }
    finally { thumbJobs.delete(dst); }
  })();
  thumbJobs.set(dst, job);
  return job;
}

function notFound() {
  return new NextResponse('Not found', {
    status: 404,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function GET(request: NextRequest, { params }: { params: { path: string[] } }) {
  const segments = params.path || [];
  if (segments.length !== 2) return notFound();

  const [dir, file] = segments;
  const ext = path.extname(file).toLowerCase();
  if (!ALLOWED_DIRS.has(dir) || !MIME[ext] || !/^[\w.\-]+$/.test(file) || file.includes('..')) {
    return notFound();
  }

  const root = process.env.UPLOADS_DIR || path.join(process.cwd(), 'public', 'uploads');
  let filePath = path.join(root, dir, file);
  let mime = MIME[ext];

  try {
    const info = await stat(filePath);
    if (!info.isFile()) return notFound();
    // ?w=720 — зменшена копія для стрічки (менше трафіку й пам'яті); якщо не вдалось — віддаємо оригінал
    const w = Number(request.nextUrl.searchParams.get('w') || 0);
    if (w && THUMB_W.has(w) && THUMB_EXT.has(ext)) {
      const dst = path.join(root, '.thumbs', String(w), dir, `${file}.webp`);
      let ready = false;
      try { ready = (await stat(dst)).isFile(); } catch { ready = await makeThumb(filePath, dst, w); }
      if (ready) { filePath = dst; mime = 'image/webp'; }
    }
    // Відео віддаємо потоком і з підтримкою Range (перемотування, iOS/Safari), без читання файлу в пам’ять
    if (ext === '.mp4') {
      const size = info.size;
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
      let start = 0;
      let end = size - 1;
      let status = 200;
      if (range && (range[1] || range[2])) {
        if (range[1]) { start = Number(range[1]); end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1; }
        else { start = Math.max(0, size - Number(range[2])); }
        if (start > end || start >= size) {
          return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
        }
        status = 206;
      }
      const stream = Readable.toWeb(createReadStream(filePath, { start, end })) as unknown as ReadableStream;
      const headers: Record<string, string> = {
        'Content-Type': MIME[ext],
        'Content-Length': String(end - start + 1),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      };
      if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
      return new NextResponse(stream, { status, headers });
    }
    const data = await readFile(filePath);
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Length': String(data.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return notFound();
  }
}
