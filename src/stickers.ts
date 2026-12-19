import { loadImage } from './compose';

const designs = [
  ['하트', '#ff417a', 'M50 88Q-5 49 14 24Q29 5 50 28Q71 5 86 24Q105 49 50 88Z'],
  ['별', '#ffc126', 'M50 8L63 34L92 39L71 59L76 89L50 75L24 89L29 59L8 39L37 34Z'],
  ['왕관', '#ffa42a', 'M19 78L9 26L34 45L50 13L66 45L91 26L81 78Z'],
  ['리본', '#ee4360', 'M48 45Q0 0 12 60Q18 75 40 57L23 84L42 79L50 57L58 79L77 84L60 57Q82 75 88 60Q100 0 52 45Z'],
  ['반짝이', '#9374fa', 'M38 14Q40 51 70 55Q40 59 38 90Q35 59 7 55Q35 51 38 14ZM75 8Q77 26 92 28Q77 30 75 46Q73 30 58 28Q73 26 75 8Z'],
  ['꽃', '#ff91c0', 'M50 23C67 -9 98 26 75 42C110 48 88 89 65 69C72 103 28 103 35 69C12 89 -10 48 25 42C2 26 33 -9 50 23Z','<circle cx="50" cy="49" r="13" fill="#ffe779"/>'],
  ['웃음', '#ffda37','M50 9A41 41 0 1 1 49.9 9Z','<path d="M35 34v9m30-9v9M30 57Q50 83 70 57" fill="none" stroke="#453029" stroke-width="6" stroke-linecap="round"/>'],
  ['번개', '#50cde5','M58 8L17 57H43L35 92L84 39H56L71 8Z'],
  ['트리', '#159975','M50 8L21 42H31L14 61H26L8 80H43V91H57V80H92L74 61H86L69 42H79Z','<circle cx="40" cy="47" r="5" fill="#ffda37"/><circle cx="62" cy="65" r="5" fill="#ff5472"/>'],
  ['산타 모자', '#f33b49','M15 69Q25 0 63 17L90 45L62 34L84 69Z','<rect x="9" y="64" width="82" height="19" rx="9" fill="white"/><circle cx="85" cy="45" r="10" fill="white"/>'],
  ['말풍선', '#84baff','M30 15H70Q93 15 93 43Q93 72 69 72H52L25 89L30 72Q7 72 7 43Q7 15 30 15Z','<path d="M32 44h1m16 0h1m16 0h1" stroke="white" stroke-width="9" stroke-linecap="round"/>'],
  ['고양이', '#ffac74','M14 49L17 12L39 29Q50 26 61 29L83 12L86 49Q98 87 50 87Q2 87 14 49Z','<path d="M32 53v3m36-3v3M45 65q5 6 10 0" stroke="#452836" stroke-width="5" fill="none" stroke-linecap="round"/>'],
];

export const stickers = designs.map(([name, color, path, detail = '']) => ({
  name,
  src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512"><path fill="${color}" stroke="white" stroke-width="7" stroke-linejoin="round" d="${path}"/>${detail}</svg>`
  ),
}));

export type Stamp = { id: number; kind: number; x: number; y: number; size: number; angle: number };

export async function stampPrint(base: HTMLCanvasElement, stamps: Stamp[]) {
  const canvas = document.createElement('canvas');
  canvas.width = base.width;
  canvas.height = base.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(base, 0, 0);
  for (const {kind, x, y, size, angle} of stamps) {
    const img = await loadImage(stickers[kind].src);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * Math.PI / 180);
    ctx.drawImage(img, -size/2, -size/2, size, size);
    ctx.restore();
  }
  return canvas;
}
