// Builds v3 05_reels.png (en + uk) by reusing 01_feed.png as the template: new headline text + reel capture in the phone screen.
// Usage: FONT_DIR=/dir/with/Roboto-Bold.ttf node materials/google_play/compose_v3_reels.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const conf = path.join(os.tmpdir(), 'compose-fonts.conf');
fs.writeFileSync(conf, `<?xml version="1.0"?><fontconfig><dir>${process.env.FONT_DIR}</dir><cachedir>${os.tmpdir()}/compose-fc</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE = conf;
const sharp = createRequire(path.join(root, 'package.json'))('sharp');

const V3 = path.join(root, 'materials/google_play/screenshots/v3');
const RAW = path.join(V3, 'raw_screens/reeels_puppies.jpg');
const TEXT = {
  uk: { pill: 'РІЛИ ТА ВІДЕО', l1: 'Короткі відео', l2: 'від своїх людей', sub: 'Дивіться ріли від людей зі своєї спільноти', feed: 'Стрічка', reels: 'Ріли' },
  en: { pill: 'REELS &amp; VIDEO', l1: 'Short videos', l2: 'from your own', sub: 'Watch reels from people in your community' },
};
const SX = 243, SY = 537, SW = 604, SH = 1213; // phone screen above the bottom nav (nav starts at y=1750)

// recolour the Feed (yellow) and Reels (white) tabs: alpha comes from the red channel, then tint white/yellow
async function swapTabs(img) {
  const tab = async (left, width, rgb) => {
    const { data, info } = await sharp(img).extract({ left, top: 1762, width, height: 76 }).raw().toBuffer({ resolveWithObject: true });
    const bg = [11, 30, 70];
    for (let i = 0; i < data.length; i += info.channels) {
      const a = Math.min(1, Math.max(0, (data[i] - bg[0]) / 244));
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(bg[c] + a * (rgb[c] - bg[c]));
    }
    return { input: await sharp(data, { raw: info }).png().toBuffer(), left, top: 1762 };
  };
  return sharp(img).composite([await tab(250, 90, [255, 255, 255]), await tab(355, 80, [255, 200, 0])]).png().toBuffer();
}

for (const lang of ['uk', 'en']) {
  const t = TEXT[lang];
  const tpl = path.join(V3, lang, '01_feed.png');
  // clean headline area: blend stretched left/right text-free strips
  const area = { top: 40, height: 460 };
  const strip = (left) => sharp(tpl).extract({ left, top: area.top, width: 50, height: area.height }).resize(1080, area.height, { fit: 'fill' }).png().toBuffer();
  const ramp = Buffer.from(`<svg width="1080" height="${area.height}"><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect width="1080" height="${area.height}" fill="url(#g)"/></svg>`);
  const rightMasked = await sharp(await strip(1030)).joinChannel(await sharp(ramp).greyscale().raw().toBuffer(), { raw: { width: 1080, height: area.height, channels: 1 } }).png().toBuffer();
  const texts = Buffer.from(`<svg width="1080" height="${area.height}"><g font-family="Roboto" font-weight="700">
    <rect x="72" y="38" width="${112 + t.pill.replace("&amp;", "&").length * 24}" height="72" rx="36" fill="#2a3a7a" fill-opacity="0.55" stroke="#c9a640" stroke-width="2"/>
    <text x="148" y="86" font-size="30" letter-spacing="3" fill="#ffd633">${t.pill}</text>
    <text x="72" y="215" font-size="96" fill="#fff">${t.l1}</text>
    <text x="72" y="305" font-size="96" fill="#ffc800">${t.l2}</text>
    <text x="72" y="380" font-size="38" font-weight="400" fill="#c8d2ee">${t.sub}</text></g></svg>`);
  let base = await sharp(tpl).composite([
    { input: await strip(0), left: 0, top: area.top },
    { input: rightMasked, left: 0, top: area.top },
    { input: texts, left: 0, top: area.top },
  ]).png().toBuffer();

  // width-fit the capture (incl. its black letterbox) to the screen; the missing top rows stay black
  const cap = await sharp(RAW).extract({ left: 0, top: 80, width: 570, height: 1075 }).resize({ width: SW }).png().toBuffer();
  const shot = await sharp({ create: { width: SW, height: SH, channels: 3, background: '#000' } })
    .composite([{ input: cap, left: 0, top: SH - Math.round(1075 * SW / 570) },
      { input: Buffer.from(`<svg width="${SW}" height="${SH}"><path d="M0 ${SH}V50A50 50 0 0 1 50 0H${SW - 50}A50 50 0 0 1 ${SW} 50V${SH}Z" fill="#fff"/></svg>`), blend: 'dest-in' }]).png().toBuffer();
  base = await sharp(base).composite([{ input: shot, left: SX, top: SY }]).png().toBuffer();
  base = await swapTabs(base);
  await sharp(base).toFile(path.join(V3, lang, '05_reels.png'));
  console.log('wrote', lang);
}
