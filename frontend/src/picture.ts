import type { CustomerProject } from './api';
import { cm, facts, rangeText, view } from './ui';

/* The wardrobe as the customer sees it now, with its sizes and price, as a picture to keep. Made in the browser; nothing is sent. */
const W = 3200, H = 2400, HEAD = 230, FOOT = 430, SIDE = 130;
type Point = [number, number, number];

/** The three size lines around the wardrobe, in metres. The screen and the picture both draw them. */
export function sizeLines({ W: w, H: h, D }: { W: number; H: number; D: number }, d: { width: number; height: number; depth: number }): [string, Point, Point, string][] {
  const z = D / 2, o = 0.14;
  return [
    ['width', [-w / 2, -h / 2 - o, z], [w / 2, -h / 2 - o, z], cm(d.width)],
    ['height', [w / 2 + o, -h / 2, z], [w / 2 + o, h / 2, z], cm(d.height)],
    ['depth', [-w / 2 - o * 0.6, -h / 2 - o * 0.4, z], [-w / 2 - o * 0.6, -h / 2 - o * 0.4, -z], cm(d.depth)]];
}

export async function savePicture(p: CustomerProject, stage: HTMLElement) {
  if (!view?.info) throw new Error('no 3D');
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 60px Assistant`, 'א1'))).catch(() => {}); // without the font, Arial
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = canvas.getContext('2d')!;
  const style = getComputedStyle(stage), css = (name: string) => style.getPropertyValue(name).trim(), own = css('background-color'), room = own === 'rgba(0, 0, 0, 0)' ? css('--soft') : own; // by day the stage is see-through
  const dark = ['evening', 'night'].includes(stage.dataset.room ?? ''), ink = dark ? '#f4f1e6' : css('--ink');
  const write = (text: string, at: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = 'right') => {
    x.font = `${weight} ${size}px Assistant, Arial, sans-serif`; x.fillStyle = color; x.textAlign = align; x.fillText(text, at, y);
  };
  x.direction = 'rtl'; x.textBaseline = 'middle';
  x.fillStyle = room; x.fillRect(0, 0, W, H);
  view.picture(W, H - HEAD - FOOT, (gl: HTMLCanvasElement, project: (...at: Point) => [number, number]) => {
    x.drawImage(gl, 0, HEAD);
    x.strokeStyle = ink; x.lineWidth = 5; x.lineCap = 'round';
    for (const [, a, b, text] of sizeLines(view!.info!, p.design)) {
      const [[x1, y1], [x2, y2]] = [a, b].map((q) => project(...q)).map(([u, v]) => [u, v + HEAD]), len = Math.hypot(x2 - x1, y2 - y1), u = (-(y2 - y1) / len) * 18, v = ((x2 - x1) / len) * 18;
      x.beginPath(); for (const [px, py] of [[x1, y1], [x2, y2]]) { x.moveTo(px - u, py - v); x.lineTo(px + u, py + v); } x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
      // A short line would hide under its number, so the number stands next to it.
      const beside = len < 300 ? 100 : 0, mx = (x1 + x2) / 2 - beside, my = (y1 + y2) / 2 + beside * 0.6; x.fillStyle = room; x.fillRect(mx - 75, my - 38, 150, 76); write(text, mx, my + 4, 58, 600, ink, 'center');
    }
  });
  write('הנגרייה', W - SIDE, 130, 92, 700, ink); write(new Date().toLocaleDateString('he-IL'), SIDE, 130, 54, 400, ink, 'left');
  const y = H - FOOT, on = css('--on'); x.fillStyle = css('--main'); x.fillRect(0, y, W, FOOT);
  write('טווח מחיר', W - SIDE, y + 88, 54, 400, on); write(rangeText(p), W - SIDE, y + 205, p.range ? 138 : 84, 700, on); write('כולל מע״מ. סופי אחרי מדידה ואישור הנגר', W - SIDE, y + 335, 50, 400, on);
  facts(p).forEach(([name, value], i) => write(`${name}: ${value}`, W / 2 - 40, y + 72 + i * 72, 48, i ? 400 : 700, on));
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
  const { width, height, depth } = p.design, link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `ארון-${[width, height, depth].map(cm).join('x')}.png` });
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
