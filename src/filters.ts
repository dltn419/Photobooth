// Presets share one strength scale between CSS thumbnails and the print canvas.
export const filters = [
  { name: '원본' },
  { name: '뽀샤시', light: 12, contrast: -8, color: 5, soft: 0.6 },
  { name: '피치', light: 6, contrast: -3, color: 18, sepia: 16, hue: -15 },
  { name: '맑은빛', light: 7, contrast: 5, color: 8, hue: 5 },
  { name: '필름', contrast: 12, color: -22, sepia: 24 },
  { name: '라일락', light: 6, contrast: -7, color: -8, hue: -19 },
  { name: '흑백', mono: 100, contrast: 10 },
  { name: '빈티지', light: -5, contrast: 5, sepia: 42 },
];

export function filterCss(index: number, strength: number) {
  if (!index || !strength) return 'none';
  const {light = 0, contrast = 0, color = 0, soft = 0, hue = 0, sepia = 0, mono = 0} = filters[index];
  const f = strength / 100;
  return [
    soft && `blur(${soft*f}px)`,
    mono && `grayscale(${mono*f}%)`,
    sepia && `sepia(${sepia*f}%)`,
    hue && `hue-rotate(${hue*f}deg)`,
    light && `brightness(${100+light*f}%)`,
    contrast && `contrast(${100+contrast*f}%)`,
    color && `saturate(${100+color*f}%)`,
  ].filter(Boolean).join(' ');
}
