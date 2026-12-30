import * as THREE from 'three';
import type { BusCompanyId } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWindowBand(ctx: CanvasRenderingContext2D, w: number, y: number, h: number, frameColor = '#d1d5db', glassDark = '#111a24', count = 8, startX = 48, endX = w - 40): void {
  const span = endX - startX;
  const cell = span / count;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(startX - 4, y - 3, span + 8, h + 6);
  for (let i = 0; i < count; i++) {
    const wx = startX + i * cell + 3;
    const ww = cell - 7;
    const grad = ctx.createLinearGradient(wx, y, wx, y + h);
    grad.addColorStop(0, '#2a3d52');
    grad.addColorStop(0.28, glassDark);
    grad.addColorStop(1, '#0b1016');
    ctx.fillStyle = grad;
    ctx.fillRect(wx, y, ww, h);
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, y, ww, h);
    // sliding window divider
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx, y + h * 0.25);
    ctx.lineTo(wx + ww, y + h * 0.25);
    ctx.stroke();
    // subtle sky glare
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(wx + 2, y + 2, ww * 0.42, h * 0.2);
  }
}

export interface BusTextureSet {
  side: THREE.CanvasTexture;
  front: THREE.CanvasTexture;
  rear: THREE.CanvasTexture;
  roofColor: string;
  baseColor: string;
}

export function createBusTextureSet(
  company: BusCompanyId,
  maxAniso: number,
  options?: { customName?: string; plateText?: string; isSecondaryPlate?: boolean; mudLevel?: number; stickerPack?: 'classic' | 'royal' | 'sport'; tier?: 1 | 2 | 3 | 4 },
): BusTextureSet {
  const [sc, s] = makeCanvas(1024, 512);
  const [fc, f] = makeCanvas(512, 512);
  const [rc, r] = makeCanvas(512, 512);

  let roofColor = '#1f2937';
  let baseColor = '#b9ca3b';

  const drawSideMud = (ctx: CanvasRenderingContext2D, mud: number) => {
    if (mud <= 0.03) return;
    // Realistic dusty lower skirt grime gradient + subtle wind-blown wheel-arch spray streaks
    const g = ctx.createLinearGradient(0, 512, 0, 290);
    g.addColorStop(0, `rgba(76, 56, 36, ${Math.min(0.68, mud * 0.72)})`);
    g.addColorStop(0.45, `rgba(104, 80, 52, ${Math.min(0.38, mud * 0.42)})`);
    g.addColorStop(1, 'rgba(104, 80, 52, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 285, 1024, 227);
    ctx.strokeStyle = `rgba(82, 60, 38, ${Math.min(0.42, mud * 0.45)})`;
    ctx.lineCap = 'round';
    for (const wx of [220, 770]) {
      for (let i = 0; i < 18; i++) {
        const sx = wx - 10 - i * 8;
        const sy = 445 - Math.random() * (65 * mud);
        ctx.lineWidth = 2 + Math.random() * 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 28 - Math.random() * 26, sy - 6 - Math.random() * 14);
        ctx.stroke();
      }
    }
  };

  if (company === 'dlink') {
    const tier = options?.tier ?? 1;
    // Tier 2 Express (lime-green), Tier 3 Super (emerald-teal VIP), Tier 4 Royal (crimson & metallic gold)
    const primaryTop = tier === 4 ? '#991b1b' : tier === 3 ? '#047857' : '#c8d63e';
    const primaryMid = tier === 4 ? '#7f1d1d' : tier === 3 ? '#065f46' : '#bac437';
    const primaryBot = tier === 4 ? '#450a0a' : tier === 3 ? '#064e3b' : '#9fa82a';
    const skirtCol = tier === 4 ? '#1e1b4b' : tier === 3 ? '#0f172a' : '#0e499c';
    baseColor = primaryMid;
    roofColor = tier === 4 ? '#b91c1c' : tier === 3 ? '#059669' : '#b8c436';

    s.fillStyle = primaryMid;
    s.fillRect(0, 0, 1024, 512);
    const bgGrad = s.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, primaryTop);
    bgGrad.addColorStop(0.55, primaryMid);
    bgGrad.addColorStop(1, primaryBot);
    s.fillStyle = bgGrad;
    s.fillRect(0, 0, 1024, 512);

    // Lower coach skirt
    s.fillStyle = skirtCol;
    s.fillRect(0, 424, 1024, 88);

    // Front corner green + orange-red flare (right side = bus front in UV!)
    s.fillStyle = '#089143';
    s.beginPath();
    s.moveTo(918, 285);
    s.lineTo(1024, 240);
    s.lineTo(1024, 445);
    s.lineTo(898, 445);
    s.closePath();
    s.fill();

    // Red-orange swoosh flame near front bumper
    s.fillStyle = '#ea3b1a';
    s.beginPath();
    s.arc(970, 392, 52, Math.PI * 0.9, Math.PI * 1.9);
    s.lineTo(1024, 412);
    s.lineTo(945, 420);
    s.closePath();
    s.fill();

    // Iconic parallel AMBER-YELLOW and PURPLE mid-body stripes!
    s.fillStyle = '#f59e0b';
    s.beginPath();
    s.moveTo(0, 274);
    s.lineTo(912, 274);
    s.lineTo(938, 304);
    s.lineTo(0, 304);
    s.closePath();
    s.fill();

    s.fillStyle = '#7e3af2';
    s.beginPath();
    s.moveTo(0, 326);
    s.lineTo(924, 326);
    s.lineTo(942, 356);
    s.lineTo(0, 356);
    s.closePath();
    s.fill();

    s.fillStyle = '#a855f7';
    s.beginPath();
    s.moveTo(0, 365);
    s.lineTo(934, 365);
    s.lineTo(948, 388);
    s.lineTo(0, 388);
    s.closePath();
    s.fill();

    if (options?.stickerPack === 'sport') {
      s.strokeStyle = '#fde047';
      s.lineWidth = 5;
      s.beginPath();
      s.moveTo(0, 314);
      s.lineTo(918, 314);
      s.stroke();
    } else if (options?.stickerPack === 'royal') {
      s.fillStyle = '#ec4899';
      s.fillRect(0, 256, 912, 8);
    }

    // Diamond/Arrow plaque with D.LINK in center
    s.fillStyle = '#c5d03b';
    s.fillRect(280, 268, 220, 48);
    s.fillStyle = '#6d28d9';
    s.beginPath();
    s.moveTo(276, 292);
    s.lineTo(312, 268);
    s.lineTo(312, 316);
    s.closePath();
    s.fill();
    s.beginPath();
    s.moveTo(504, 292);
    s.lineTo(468, 268);
    s.lineTo(468, 316);
    s.closePath();
    s.fill();
    s.font = 'bold 42px Oxanium, sans-serif';
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    s.fillStyle = '#1f2937';
    s.fillText('D.LINK', 390, 294);
    s.fillStyle = '#b91c1c';
    s.fillText('D.LINK', 388, 292);

    // SIHDER emblem near rear
    s.font = 'italic bold 30px Oxanium, sans-serif';
    s.fillStyle = '#0f172a';
    s.fillText('SIHDER', 110, 404);
    s.fillStyle = '#dc2626';
    s.fillText('SIHDER', 107, 401);

    // Windows with silver frames
    drawWindowBand(s, 1024, 96, 152, tier === 4 ? '#fde047' : '#d8dee9', '#12222c', 9, 44, 920);
    // Roof rail banner & Tier badge
    s.font = 'bold 26px Oxanium, sans-serif';
    s.fillStyle = tier >= 3 ? '#fef08a' : '#1e293b';
    const tierTag = tier === 4 ? 'D.LINK ROYAL' : tier === 3 ? 'D.LINK SUPER' : tier === 2 ? 'D.LINK EXPRESS' : 'D.LINK';
    s.fillText(tierTag, 512, 68);
    // "MA" corner lettering next to windshield
    s.font = 'bold 54px sans-serif';
    s.fillStyle = tier === 4 ? '#fde047' : '#dc2626';
    s.fillText('MA', 958, 134);

    // FRONT face
    f.fillStyle = primaryMid;
    f.fillRect(0, 0, 512, 512);
    // Red / Gold arched roof hood banner
    f.fillStyle = tier === 4 ? '#1e1b4b' : '#be123c';
    f.fillRect(0, 0, 512, 86);
    f.fillStyle = tier === 4 ? '#eab308' : '#0f766e';
    f.fillRect(0, 80, 512, 16);
    // Custom bus name banner on red header
    const frontTitle = (options?.customName || 'D.LINK').trim();
    f.font = 'bold 54px "Hind Siliguri", Oxanium, sans-serif';
    f.textAlign = 'center';
    f.textBaseline = 'middle';
    f.strokeStyle = '#090d16';
    f.lineWidth = 7;
    f.strokeText(frontTitle, 256, 46);
    f.fillStyle = '#fef08a';
    f.fillText(frontTitle, 256, 46);

    // Teal side cheeks + yellow mid nose band
    f.fillStyle = '#059669';
    f.fillRect(0, 96, 38, 224);
    f.fillRect(474, 96, 38, 224);
    f.fillStyle = '#eab308';
    f.fillRect(0, 326, 512, 64);
    // Red V-band & black grill
    f.fillStyle = '#dc2626';
    f.beginPath();
    f.moveTo(0, 382);
    f.lineTo(512, 382);
    f.lineTo(486, 422);
    f.lineTo(26, 422);
    f.closePath();
    f.fill();
    f.fillStyle = '#0f172a';
    drawRoundedRect(f, 92, 386, 328, 30, 6);
    f.fill();
    // Royal blue lower skirt lip
    f.fillStyle = '#0f4c9c';
    f.fillRect(0, 444, 512, 68);
    // Yellow lower bumper accent
    f.fillStyle = '#facc15';
    f.fillRect(0, 422, 512, 22);

    // Windshield glass backdrop
    const wg = f.createLinearGradient(0, 100, 0, 320);
    wg.addColorStop(0, '#1e3a4c');
    wg.addColorStop(1, '#091118');
    f.fillStyle = wg;
    drawRoundedRect(f, 38, 102, 436, 214, 18);
    f.fill();
    f.strokeStyle = '#111827';
    f.lineWidth = 8;
    f.stroke();

    // Circular "ধামরাই গুলিস্তান" badge painted on front windshield glass
    f.save();
    f.beginPath();
    f.arc(256, 180, 56, 0, Math.PI * 2);
    f.fillStyle = 'rgba(91, 33, 182, 0.88)';
    f.fill();
    f.lineWidth = 5;
    f.strokeStyle = '#fde047';
    f.stroke();
    f.lineWidth = 2;
    f.strokeStyle = '#ffffff';
    f.beginPath();
    f.arc(256, 180, 50, 0, Math.PI * 2);
    f.stroke();
    f.textAlign = 'center';
    f.textBaseline = 'middle';
    f.fillStyle = '#fef08a';
    f.font = 'bold 21px "Hind Siliguri", sans-serif';
    f.fillText('ধামরাই', 256, 166);
    f.fillStyle = '#ffffff';
    f.font = 'bold 20px "Hind Siliguri", sans-serif';
    f.fillText('গুলিস্তান', 256, 195);
    f.restore();

    // ICONIC PURPLE ROUTE PLATES (from IMG_3fba1666!)
    // Plate 1: গুলিস্তান (on windshield lower corner)
    const primaryPlate = options?.plateText || 'গুলিস্তান';
    f.fillStyle = '#5b21b6';
    drawRoundedRect(f, 294, 250, 168, 52, 6);
    f.fill();
    f.strokeStyle = '#ffffff';
    f.lineWidth = 3;
    f.stroke();
    f.fillStyle = '#ffffff';
    f.font = 'bold 30px "Hind Siliguri", sans-serif';
    f.fillText(primaryPlate, 378, 277);

    // Plate 2: ধামরাই সার্ভিস (on lower front grill/bumper)
    f.fillStyle = '#5b21b6';
    drawRoundedRect(f, 164, 428, 184, 62, 6);
    f.fill();
    f.strokeStyle = '#ffffff';
    f.lineWidth = 3;
    f.stroke();
    f.fillStyle = '#ffffff';
    f.font = 'bold 26px "Hind Siliguri", sans-serif';
    f.fillText('ধামরাই', 256, 449);
    f.font = 'bold 19px "Hind Siliguri", sans-serif';
    f.fillText('সার্ভিস', 256, 474);

    // Green BD number plate
    f.fillStyle = '#15803d';
    f.fillRect(46, 456, 94, 34);
    f.strokeStyle = '#f8fafc';
    f.lineWidth = 2;
    f.strokeRect(46, 456, 94, 34);
    f.fillStyle = '#ffffff';
    f.font = 'bold 12px "Hind Siliguri", sans-serif';
    f.fillText('ঢাকা মেট্রো-ব', 93, 468);
    f.font = 'bold 13px monospace';
    f.fillText('১১-৮৩১২', 93, 482);

    // REAR face
    r.fillStyle = '#beca38';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#7e3af2';
    r.fillRect(0, 326, 512, 48);
    r.fillStyle = '#f59e0b';
    r.fillRect(0, 286, 512, 34);
    r.fillStyle = '#0e499c';
    r.fillRect(0, 422, 512, 90);
    r.fillStyle = '#111827';
    drawRoundedRect(r, 48, 108, 416, 146, 14);
    r.fill();
    r.fillStyle = '#fef08a';
    r.font = 'bold 46px Oxanium, sans-serif';
    r.textAlign = 'center';
    r.fillText(frontTitle, 256, 192);
    // Purple rear plate
    r.fillStyle = '#5b21b6';
    drawRoundedRect(r, 176, 392, 160, 46, 5);
    r.fill();
    r.strokeStyle = '#fff';
    r.lineWidth = 2.5;
    r.stroke();
    r.fillStyle = '#fff';
    r.font = 'bold 24px "Hind Siliguri", sans-serif';
    r.fillText('ধামরাই সার্ভিস', 256, 416);
  } else if (company === 'rajdhani') {
    // Photo 1: Bright RED + yellow/sky-blue wave & diamond logo + রাজধানী সুপার সার্ভিস
    baseColor = '#dc2626';
    roofColor = '#b91c1c';
    s.fillStyle = '#e11d24';
    s.fillRect(0, 0, 1024, 512);
    // Yellow & sky-blue wave band
    s.fillStyle = '#0ea5e9';
    s.beginPath();
    s.moveTo(0, 278);
    s.bezierCurveTo(320, 240, 620, 360, 1024, 290);
    s.lineTo(1024, 348);
    s.bezierCurveTo(640, 405, 320, 298, 0, 336);
    s.closePath();
    s.fill();
    s.fillStyle = '#facc15';
    s.beginPath();
    s.moveTo(0, 315);
    s.bezierCurveTo(320, 285, 620, 395, 1024, 332);
    s.lineTo(1024, 378);
    s.bezierCurveTo(620, 435, 320, 325, 0, 365);
    s.closePath();
    s.fill();
    // Diamond emblem
    s.fillStyle = '#1d4ed8';
    s.beginPath();
    s.moveTo(512, 260);
    s.lineTo(590, 340);
    s.lineTo(512, 420);
    s.lineTo(434, 340);
    s.closePath();
    s.fill();
    s.strokeStyle = '#fde047';
    s.lineWidth = 8;
    s.stroke();
    drawWindowBand(s, 1024, 92, 150, '#e2e8f0', '#0f172a', 9, 44, 940);
    s.font = 'bold 42px "Hind Siliguri", sans-serif';
    s.textAlign = 'center';
    s.fillStyle = '#fef08a';
    s.fillText('রাজধানী সুপার সার্ভিস', 512, 456);

    // Front
    f.fillStyle = '#dc2626';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#ffffff';
    f.fillRect(0, 0, 512, 34);
    f.fillStyle = '#0284c7';
    f.font = 'bold 20px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText('ফি আমানিল্লাহ', 256, 22);
    f.fillStyle = '#b91c1c';
    f.fillRect(0, 34, 512, 58);
    f.fillStyle = '#ffffff';
    f.font = 'bold 44px "Hind Siliguri", sans-serif';
    f.fillText('রাজধানী', 256, 72);
    f.fillStyle = '#0f172a';
    drawRoundedRect(f, 36, 100, 440, 210, 18);
    f.fill();
    // Sky-blue + yellow mustache swoops around headlights
    f.strokeStyle = '#0ea5e9';
    f.lineWidth = 18;
    f.beginPath();
    f.moveTo(26, 355);
    f.quadraticCurveTo(160, 330, 256, 392);
    f.quadraticCurveTo(352, 330, 486, 355);
    f.stroke();
    f.strokeStyle = '#facc15';
    f.lineWidth = 9;
    f.stroke();
    f.fillStyle = '#111827';
    f.fillRect(156, 355, 200, 46);
    f.fillStyle = '#15803d';
    f.fillRect(210, 456, 92, 34);

    r.fillStyle = '#dc2626';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#0ea5e9';
    r.fillRect(0, 290, 512, 42);
    r.fillStyle = '#facc15';
    r.fillRect(0, 336, 512, 28);
    r.fillStyle = '#ffffff';
    r.font = 'bold 38px "Hind Siliguri", sans-serif';
    r.textAlign = 'center';
    r.fillText('রাজধানী', 256, 175);
  } else if (company === 'sb_link') {
    // Photos 2 & 4: Teal-green & cyan-blue body, red/yellow stripe ending in sunburst circle, white window frames
    baseColor = '#0d9488';
    roofColor = '#0284c7';
    s.fillStyle = '#0ea5a4';
    s.fillRect(0, 0, 1024, 512);
    // Upper sky-blue roof band
    s.fillStyle = '#0284c7';
    s.fillRect(0, 0, 1024, 90);
    // Long red + yellow sweeping stripe ending in sunburst circle
    s.fillStyle = '#dc2626';
    s.beginPath();
    s.moveTo(0, 275);
    s.lineTo(860, 275);
    s.quadraticCurveTo(960, 275, 1024, 210);
    s.lineTo(1024, 260);
    s.quadraticCurveTo(950, 320, 860, 315);
    s.lineTo(0, 315);
    s.closePath();
    s.fill();
    s.fillStyle = '#facc15';
    s.fillRect(0, 320, 885, 22);
    // Iconic sunburst disc on side
    s.fillStyle = '#f59e0b';
    s.beginPath();
    s.arc(105, 360, 58, 0, Math.PI * 2);
    s.fill();
    s.strokeStyle = '#dc2626';
    s.lineWidth = 10;
    s.stroke();
    s.fillStyle = '#dc2626';
    s.font = 'bold 42px "Hind Siliguri", sans-serif';
    s.textAlign = 'center';
    s.fillText('ঢাকা এস.বি লিংক', 560, 268);
    drawWindowBand(s, 1024, 96, 152, '#f8fafc', '#132436', 9, 40, 940);

    // Front (Photo 4)
    f.fillStyle = '#0d9488';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#0f3f72';
    f.fillRect(0, 0, 512, 92);
    f.fillStyle = '#ffffff';
    f.font = 'bold 38px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText('ঢাকা এস.বি লিংক লিঃ', 256, 56);
    f.fillStyle = '#111827';
    drawRoundedRect(f, 36, 98, 440, 212, 16);
    f.fill();
    // Multicolor red-yellow-green bumper mask
    f.fillStyle = '#facc15';
    f.fillRect(0, 326, 512, 44);
    f.fillStyle = '#dc2626';
    f.fillRect(0, 370, 512, 142);
    f.fillStyle = '#22c55e';
    f.beginPath();
    f.moveTo(40, 326);
    f.lineTo(472, 326);
    f.lineTo(395, 420);
    f.lineTo(117, 420);
    f.closePath();
    f.fill();
    f.fillStyle = '#111827';
    f.fillRect(148, 352, 216, 48);
    f.fillStyle = '#15803d';
    f.fillRect(208, 456, 96, 36);

    r.fillStyle = '#0d9488';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#dc2626';
    r.fillRect(0, 330, 512, 38);
    r.fillStyle = '#facc15';
    r.fillRect(0, 374, 512, 24);
    r.fillStyle = '#ffffff';
    r.font = 'bold 34px "Hind Siliguri", sans-serif';
    r.textAlign = 'center';
    r.fillText('এস.বি লিংক', 256, 180);
  } else if (company === 'thikana') {
    // Photo 3: Bright grass green, diagonal red stripes + chevron arrows, MASUM, ঠিকানা এক্সপ্রেস
    baseColor = '#22c55e';
    roofColor = '#16a34a';
    s.fillStyle = '#26b33c';
    s.fillRect(0, 0, 1024, 512);
    // Red diagonal stripes & chevron blocks
    s.fillStyle = '#ef4444';
    for (let i = 0; i < 4; i++) {
      s.beginPath();
      s.moveTo(220 + i * 165, 270);
      s.lineTo(340 + i * 165, 270);
      s.lineTo(250 + i * 165, 460);
      s.lineTo(130 + i * 165, 460);
      s.closePath();
      s.fill();
    }
    // Red boxed label ঠিকানা এক্সপ্রেস
    s.fillStyle = '#dc2626';
    s.fillRect(620, 290, 250, 72);
    s.strokeStyle = '#ffffff';
    s.lineWidth = 4;
    s.strokeRect(620, 290, 250, 72);
    s.fillStyle = '#ffffff';
    s.font = 'bold 34px "Hind Siliguri", sans-serif';
    s.textAlign = 'center';
    s.fillText('ঠিকানা এক্সপ্রেস', 745, 336);
    s.fillStyle = '#facc15';
    s.font = 'italic bold 30px sans-serif';
    s.fillText('MASUM', 820, 278);
    drawWindowBand(s, 1024, 88, 152, '#d1d5db', '#111827', 9, 44, 940);

    // Front (pink/silver/green/red grill!)
    f.fillStyle = '#22c55e';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#db2777';
    f.fillRect(0, 0, 512, 86);
    f.fillStyle = '#ffffff';
    f.font = 'bold 46px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText('ঠিকানা', 256, 54);
    f.fillStyle = '#111827';
    drawRoundedRect(f, 36, 98, 440, 210, 16);
    f.fill();
    f.fillStyle = '#e5e7eb';
    f.fillRect(0, 314, 512, 34);
    f.fillStyle = '#ec4899';
    f.fillRect(0, 348, 512, 22);
    f.fillStyle = '#ef4444';
    f.fillRect(0, 446, 512, 66);
    f.fillStyle = '#facc15';
    f.fillRect(108, 378, 296, 46);
    f.fillStyle = '#111827';
    f.fillRect(156, 386, 200, 30);

    r.fillStyle = '#22c55e';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#ef4444';
    r.fillRect(0, 300, 512, 64);
    r.fillStyle = '#ffffff';
    r.font = 'bold 42px "Hind Siliguri", sans-serif';
    r.textAlign = 'center';
    r.fillText('ঠিকানা', 256, 180);
  } else if (company === 'sebalink' || company === 'selfie') {
    // Photos 5 & 9: Royal blue lower body, white upper cap, sky-blue & white FLORAL/KOLKA SWIRL design!
    baseColor = '#0259b8';
    roofColor = '#f1f5f9';
    s.fillStyle = '#0152a8';
    s.fillRect(0, 0, 1024, 512);
    // White upper strip above/around rear
    s.fillStyle = '#f8fafc';
    s.fillRect(0, 0, 1024, 88);
    s.fillStyle = '#dc2626';
    s.fillRect(0, 82, 1024, 14);
    // Sky-blue & white floral leaf/swirl motifs (ফুল-কল্কি ডিজাইন!)
    for (let i = 0; i < 6; i++) {
      const cx = 110 + i * 165;
      const cy = 370 + (i % 2) * 18;
      s.strokeStyle = i % 2 === 0 ? '#7dd3fc' : '#f8fafc';
      s.lineWidth = 11;
      s.beginPath();
      s.moveTo(cx - 80, 500);
      s.bezierCurveTo(cx - 50, cy - 85, cx + 65, cy - 55, cx + 90, 495);
      s.stroke();
      s.fillStyle = 'rgba(186, 230, 253, 0.85)';
      s.beginPath();
      s.ellipse(cx + 12, cy - 18, 28, 12, -0.5, 0, Math.PI * 2);
      s.fill();
      s.fillStyle = '#ffffff';
      s.beginPath();
      s.ellipse(cx - 18, cy + 16, 22, 9, 0.45, 0, Math.PI * 2);
      s.fill();
    }
    drawWindowBand(s, 1024, 96, 152, '#cbd5e1', '#0f172a', 9, 44, 940);
    s.fillStyle = '#f8fafc';
    s.font = 'bold 34px "Hind Siliguri", sans-serif';
    s.textAlign = 'center';
    s.fillText(company === 'sebalink' ? 'সেবালিং' : 'সেলফী পরিবহন লিঃ', 520, 476);

    // Front (Photo 9)
    f.fillStyle = '#0369b8';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#0f172a';
    drawRoundedRect(f, 34, 28, 444, 260, 18);
    f.fill();
    f.fillStyle = '#ffffff';
    f.font = 'bold 38px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText(company === 'sebalink' ? 'সেবালিং পরিবহন' : 'সেলফী পরিবহন লিঃ', 256, 72);
    // White band below glass + red accent
    f.fillStyle = '#f1f5f9';
    f.fillRect(0, 294, 512, 42);
    f.fillStyle = '#be123c';
    f.fillRect(148, 306, 216, 18);
    // Magenta fog light corners
    f.fillStyle = '#9d174d';
    f.fillRect(0, 412, 86, 62);
    f.fillRect(426, 412, 86, 62);
    f.fillStyle = '#111827';
    f.fillRect(156, 358, 200, 58);
    f.fillStyle = '#15803d';
    f.fillRect(208, 448, 96, 36);

    // Rear (Photo 5 exact!)
    r.fillStyle = '#f1f5f9';
    r.fillRect(0, 0, 512, 290);
    r.fillStyle = '#0152a8';
    r.fillRect(0, 290, 512, 222);
    r.fillStyle = '#111827';
    drawRoundedRect(r, 76, 40, 360, 92, 12);
    r.fill();
    r.fillStyle = '#ffffff';
    r.font = 'bold 46px "Hind Siliguri", sans-serif';
    r.textAlign = 'center';
    r.fillText(company === 'sebalink' ? 'সেবালিং' : 'সেলফী', 256, 98);
    // Red-framed louvered rear engine grill
    r.fillStyle = '#e11d48';
    drawRoundedRect(r, 86, 240, 340, 150, 14);
    r.fill();
    r.fillStyle = '#0f172a';
    drawRoundedRect(r, 104, 258, 304, 114, 8);
    r.fill();
    // White floral arc beneath grill
    r.strokeStyle = '#bae6fd';
    r.lineWidth = 10;
    r.beginPath();
    r.arc(256, 468, 70, Math.PI, Math.PI * 2);
    r.stroke();
  } else if (company === 'moumita') {
    // Photo 6: Bright lime-green body + sweeping curved YELLOW & RED stripes + blue lower bumper
    baseColor = '#65d13a';
    roofColor = '#56bc2f';
    s.fillStyle = '#6bd13e';
    s.fillRect(0, 0, 1024, 512);
    // Sweeping yellow & red curved swoosh
    s.fillStyle = '#facc15';
    s.beginPath();
    s.moveTo(0, 260);
    s.quadraticCurveTo(380, 385, 1024, 240);
    s.lineTo(1024, 326);
    s.quadraticCurveTo(380, 445, 0, 315);
    s.closePath();
    s.fill();
    s.fillStyle = '#ef4444';
    s.beginPath();
    s.moveTo(0, 318);
    s.quadraticCurveTo(390, 455, 1024, 330);
    s.lineTo(1024, 376);
    s.quadraticCurveTo(390, 495, 0, 360);
    s.closePath();
    s.fill();
    drawWindowBand(s, 1024, 88, 152, '#e2e8f0', '#111827', 9, 44, 940);

    // Front
    f.fillStyle = '#6bd13e';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#dc2626';
    f.fillRect(0, 0, 512, 84);
    f.fillStyle = '#ffffff';
    f.font = 'bold 42px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText('মৌমিতা ট্রান্সপোর্ট লিঃ', 256, 52);
    f.fillStyle = '#111827';
    drawRoundedRect(f, 36, 94, 440, 214, 16);
    f.fill();
    f.fillStyle = '#dc2626';
    f.fillRect(148, 342, 216, 46);
    f.fillStyle = '#facc15';
    f.fillRect(0, 412, 512, 32);
    f.fillStyle = '#1d4ed8';
    f.fillRect(0, 446, 512, 66);

    r.fillStyle = '#6bd13e';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#facc15';
    r.fillRect(0, 290, 512, 42);
    r.fillStyle = '#ef4444';
    r.fillRect(0, 336, 512, 38);
    r.fillStyle = '#1d4ed8';
    r.fillRect(0, 440, 512, 72);
  } else if (company === 'savar') {
    // Photo 7: Forest/leaf green, wavy red & sky-blue stripes, sunflowers flanking orange semicircle!
    baseColor = '#2e7d32';
    roofColor = '#b91c1c';
    s.fillStyle = '#388e3c';
    s.fillRect(0, 0, 1024, 512);
    s.fillStyle = '#1e3a8a';
    s.fillRect(0, 442, 1024, 70);
    s.strokeStyle = '#ef4444';
    s.lineWidth = 22;
    s.beginPath();
    s.moveTo(0, 320);
    s.bezierCurveTo(300, 250, 700, 390, 1024, 300);
    s.stroke();
    s.strokeStyle = '#38bdf8';
    s.lineWidth = 14;
    s.beginPath();
    s.moveTo(0, 358);
    s.bezierCurveTo(300, 288, 700, 428, 1024, 338);
    s.stroke();
    drawWindowBand(s, 1024, 92, 150, '#d1d5db', '#111827', 9, 44, 940);

    // Front
    f.fillStyle = '#388e3c';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#dc2626';
    f.fillRect(0, 0, 512, 86);
    f.fillStyle = '#ffffff';
    f.font = 'bold 40px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText('সাভার পরিবহন লিঃ', 256, 52);
    f.fillStyle = '#111827';
    drawRoundedRect(f, 36, 94, 440, 212, 16);
    f.fill();
    f.fillStyle = '#f97316';
    f.beginPath();
    f.arc(256, 488, 92, Math.PI, Math.PI * 2);
    f.fill();
    // Twin sunflowers!
    for (const fx of [136, 376]) {
      f.fillStyle = '#facc15';
      f.beginPath();
      f.arc(fx, 456, 18, 0, Math.PI * 2);
      f.fill();
      f.fillStyle = '#78350f';
      f.beginPath();
      f.arc(fx, 456, 8, 0, Math.PI * 2);
      f.fill();
    }
    f.fillStyle = '#15803d';
    f.fillRect(212, 444, 88, 34);

    r.fillStyle = '#388e3c';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#ef4444';
    r.fillRect(0, 310, 512, 34);
    r.fillStyle = '#1e3a8a';
    r.fillRect(0, 444, 512, 68);
  } else if (company === 'boishakhi') {
    // Photo 8: Cream/ghee body, terracotta orange-red top band, bold RED W-wave stripe!
    baseColor = '#e6d6a3';
    roofColor = '#d84a2a';
    s.fillStyle = '#e7d7a3';
    s.fillRect(0, 0, 1024, 512);
    s.fillStyle = '#d94826';
    s.fillRect(0, 0, 1024, 96);
    s.fillStyle = '#e53935';
    s.fillRect(0, 464, 1024, 48);
    // Bold red W-wave stripes along cream body
    s.strokeStyle = '#dc2626';
    s.lineWidth = 26;
    s.lineCap = 'round';
    s.beginPath();
    s.moveTo(60, 420);
    s.quadraticCurveTo(210, 270, 350, 420);
    s.quadraticCurveTo(490, 270, 630, 420);
    s.quadraticCurveTo(770, 270, 910, 420);
    s.stroke();
    s.fillStyle = '#dc2626';
    s.font = 'bold 38px "Hind Siliguri", sans-serif';
    s.textAlign = 'center';
    s.fillText('বৈশাখী পরিবহন', 220, 286);
    drawWindowBand(s, 1024, 96, 150, '#991b1b', '#132a1d', 9, 44, 940);

    // Front
    f.fillStyle = '#e7d7a3';
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = '#d94826';
    f.fillRect(0, 0, 512, 92);
    f.fillStyle = '#fef08a';
    f.font = 'bold 44px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText('বৈশাখী', 256, 56);
    f.fillStyle = '#111827';
    drawRoundedRect(f, 36, 98, 440, 210, 16);
    f.fill();
    f.fillStyle = '#dc2626';
    f.fillRect(0, 350, 512, 162);
    f.fillStyle = '#1d4ed8';
    f.fillRect(104, 410, 304, 52);

    r.fillStyle = '#e7d7a3';
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = '#d94826';
    r.fillRect(0, 0, 512, 96);
    r.fillStyle = '#dc2626';
    r.fillRect(0, 320, 512, 46);
  } else {
    // Highway & secondary local operators (Hanif, Royal, Nabil, Shyamoli, etc.)
    const palette: Record<string, { body: string; stripe: string; accent: string; label: string }> = {
      shefali: { body: '#0ea5e9', stripe: '#facc15', accent: '#0369a1', label: 'শেফালী' },
      labbaik: { body: '#f59e0b', stripe: '#1e293b', accent: '#b45309', label: 'লাব্বাইক' },
      hanif: { body: '#ffffff', stripe: '#dc2626', accent: '#1e293b', label: 'হানিফ এন্টারপ্রাইজ' },
      royal: { body: '#1e1b4b', stripe: '#fbbf24', accent: '#7c3aed', label: 'রয়্যাল কোচ' },
      sonar_tori: { body: '#059669', stripe: '#fde047', accent: '#065f46', label: 'সোনার তরী' },
      nabil: { body: '#111827', stripe: '#e11d48', accent: '#f43f5e', label: 'নাবিল পরিবহন' },
      shyamoli: { body: '#dc2626', stripe: '#ffffff', accent: '#991b1b', label: 'শ্যামলী পরিবহন' },
      lal_sobuj: { body: '#15803d', stripe: '#dc2626', accent: '#ffffff', label: 'লাল সবুজ' },
      nabila: { body: '#0284c7', stripe: '#f97316', accent: '#e0f2fe', label: 'নাবিলা পরিবহন' },
      nadim: { body: '#0f766e', stripe: '#facc15', accent: '#115e59', label: 'নাদিম পরিবহন' },
      green_line: { body: '#15803d', stripe: '#f8fafc', accent: '#14532d', label: 'গ্রীন লাইন' },
    };
    const p = palette[company] || palette.hanif;
    baseColor = p.body;
    roofColor = p.accent;

    s.fillStyle = p.body;
    s.fillRect(0, 0, 1024, 512);
    s.fillStyle = p.stripe;
    s.fillRect(0, 290, 1024, 52);
    s.fillStyle = p.accent;
    s.fillRect(0, 425, 1024, 87);
    s.fillStyle = p.body === '#ffffff' || p.body === '#f59e0b' ? '#111827' : '#ffffff';
    s.font = 'bold 44px "Hind Siliguri", sans-serif';
    s.textAlign = 'center';
    s.fillText(p.label, 512, 392);
    drawWindowBand(s, 1024, 86, 152, '#d1d5db', '#0f172a', 9, 44, 940);

    f.fillStyle = p.body;
    f.fillRect(0, 0, 512, 512);
    f.fillStyle = p.stripe;
    f.fillRect(0, 0, 512, 86);
    f.fillStyle = p.stripe === '#ffffff' ? '#111827' : '#ffffff';
    f.font = 'bold 40px "Hind Siliguri", sans-serif';
    f.textAlign = 'center';
    f.fillText(p.label, 256, 54);
    f.fillStyle = '#0f172a';
    drawRoundedRect(f, 36, 98, 440, 212, 16);
    f.fill();
    f.fillStyle = p.accent;
    f.fillRect(0, 420, 512, 92);

    r.fillStyle = p.body;
    r.fillRect(0, 0, 512, 512);
    r.fillStyle = p.stripe;
    r.fillRect(0, 300, 512, 48);
  }

  // Apply realistic mud/dust coating if dirty
  const mud = options?.mudLevel ?? 0;
  drawSideMud(s, mud);
  if (mud > 0.04) {
    const fg = f.createLinearGradient(0, 512, 0, 320);
    fg.addColorStop(0, `rgba(74, 52, 32, ${Math.min(0.8, mud * 0.85)})`);
    fg.addColorStop(1, 'rgba(74, 52, 32, 0)');
    f.fillStyle = fg;
    f.fillRect(0, 310, 512, 202);
    const rg = r.createLinearGradient(0, 512, 0, 260);
    rg.addColorStop(0, `rgba(74, 52, 32, ${Math.min(0.85, mud * 0.9)})`);
    rg.addColorStop(1, 'rgba(74, 52, 32, 0)');
    r.fillStyle = rg;
    r.fillRect(0, 240, 512, 272);
  }

  return {
    side: finalizeTexture(sc, maxAniso),
    front: finalizeTexture(fc, maxAniso),
    rear: finalizeTexture(rc, maxAniso),
    roofColor,
    baseColor,
  };
}

export function createAsphaltTexture(maxAniso: number, repeatY = 24): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  // Deep realistic dark charcoal-black bitumen asphalt (fresh/weathered Dhaka highway tarmac)
  ctx.fillStyle = '#171a1f';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle dark shoulder edge darkening & center crown highlight
  const edgeGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  edgeGrad.addColorStop(0, 'rgba(6,8,10,0.45)');
  edgeGrad.addColorStop(0.08, 'rgba(20,23,28,0)');
  edgeGrad.addColorStop(0.47, 'rgba(255,255,255,0.03)');
  edgeGrad.addColorStop(0.53, 'rgba(255,255,255,0.03)');
  edgeGrad.addColorStop(0.92, 'rgba(20,23,28,0)');
  edgeGrad.addColorStop(1, 'rgba(6,8,10,0.45)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Fine mineral aggregate stone speckle (realistic dark grain, never flat)
  for (let i = 0; i < 22000; i++) {
    const v = 14 + Math.floor(Math.random() * 28);
    const alpha = 0.25 + Math.random() * 0.4;
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},${alpha})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 512, 1.5, 1.5);
  }

  // Subtle polished dark rubber tire-track wear grooves along the 4 lanes
  for (const rx of [95, 200, 315, 415, 570, 675, 790, 895]) {
    const tg = ctx.createLinearGradient(rx, 0, rx + 52, 0);
    tg.addColorStop(0, 'rgba(5,7,9,0)');
    tg.addColorStop(0.5, 'rgba(5,7,9,0.34)');
    tg.addColorStop(1, 'rgba(5,7,9,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(rx, 0, 52, 512);
  }

  // Soft hairline bitumen tar seams for realistic highway feel
  ctx.strokeStyle = 'rgba(8,10,13,0.42)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const cx = Math.random() * 1024;
    const cy = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + (Math.random() - 0.5) * 40, cy + 40 + Math.random() * 90);
    ctx.stroke();
  }

  // Wide outer crisp white shoulder lines
  ctx.fillStyle = '#e5e9f0';
  ctx.fillRect(22, 0, 11, 512);
  ctx.fillRect(991, 0, 11, 512);

  // Inner yellow median edge strips (left & right of central raised divider/lamps)
  ctx.fillStyle = '#eab308';
  ctx.fillRect(474, 0, 9, 512);
  ctx.fillRect(541, 0, 9, 512);

  // Crisp white dashed lane dividers separating the 2 wide lanes on each carriageway
  ctx.fillStyle = '#f1f5f9';
  for (let y = 18; y < 512; y += 96) {
    ctx.fillRect(248, y, 10, 54);
    ctx.fillRect(766, y, 10, 54);
  }

  return finalizeTexture(c, maxAniso, 1, repeatY);
}

export function createGrassTerrainTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Deep lush tropical Bengal meadow green
  ctx.fillStyle = '#1b3617';
  ctx.fillRect(0, 0, 512, 512);

  // Organic layered radial turf patches (soft blends, zero blocky squares!)
  for (let i = 0; i < 220; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 18 + Math.random() * 52;
    const shade = Math.random();
    const color =
      shade < 0.35
        ? 'rgba(18,40,15,0.28)'
        : shade < 0.7
          ? 'rgba(34,68,26,0.24)'
          : shade < 0.9
            ? 'rgba(46,79,28,0.18)'
            : 'rgba(54,48,26,0.14)'; // tiny hint of damp earth
    const grad = ctx.createRadialGradient(px, py, 2, px, py, rad);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(27,54,23,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine organic grass blade strokes for realistic close-up richness
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9500; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const len = 3 + Math.random() * 6;
    const g = 46 + Math.floor(Math.random() * 44);
    const r = Math.floor(g * 0.48 + Math.random() * 8);
    const b = Math.floor(g * 0.32);
    ctx.strokeStyle = `rgba(${r},${g},${b},0.48)`;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + (Math.random() - 0.5) * 3, by - len);
    ctx.stroke();
  }

  return finalizeTexture(c, maxAniso, 96, 96);
}

export function createBuildingFacadeTexture(
  baseHex: string,
  accentHex: string,
  rows: number,
  cols: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  // Subtle weathering plaster speckles
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 6, 3);
  }
  // Ground floor shop shutters
  const cellW = 512 / cols;
  const floorH = 440 / rows;
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 444, 512, 68);
  for (let col = 0; col < cols; col++) {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(col * cellW + 10, 456, cellW - 20, 54);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    for (let sy = 464; sy < 508; sy += 7) {
      ctx.beginPath();
      ctx.moveTo(col * cellW + 10, sy);
      ctx.lineTo(col * cellW + cellW - 10, sy);
      ctx.stroke();
    }
  }
  // Upper floors windows + subtle balcony rail
  for (let row = 0; row < rows; row++) {
    const wy = 22 + row * floorH;
    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + 16;
      const ww = cellW - 32;
      const wh = floorH * 0.52;
      ctx.fillStyle = '#1b2634';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,244,214,0.12)';
      if ((row + col) % 3 === 0) ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      // Dhaka grille/balcony bar
      ctx.fillStyle = 'rgba(30,41,59,0.55)';
      ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 5);
    }
  }
  return finalizeTexture(c, maxAniso);
}

export function createSignTexture(
  title: string,
  subtitle: string | undefined,
  bgColor: string,
  textColor: string,
  maxAniso: number,
  borderColor = '#ffffff',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 150);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  const maxLen = title.length;
  const fontSize = maxLen > 24 ? 30 : maxLen > 16 ? 36 : 44;
  ctx.font = `bold ${fontSize}px "Hind Siliguri", Oxanium, sans-serif`;
  ctx.fillText(title, 256, subtitle ? 64 : 82, 470);
  if (subtitle) {
    ctx.font = '600 22px "Hind Siliguri", sans-serif';
    ctx.fillStyle = textColor === '#ffffff' ? '#fef08a' : '#334155';
    ctx.fillText(subtitle, 256, 114, 460);
  }
  return finalizeTexture(c, maxAniso);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 120);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
