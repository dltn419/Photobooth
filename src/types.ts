export type Photo = {
  id: string;
  src: string;
};

export type FrameSlot = {
  x: number;
  y: number;
  w: number;
  h: number;
  photoId: string | null;
};

export type FrameTemplate = {
  id: string;
  name: string;
  bgColor: string;
  slots: FrameSlot[];
  overlayUrl?: string;
  decorations?: string;
};

export const APP_TITLE = '파천 네컷';
export const FRAME_W = 1181;
export const FRAME_H = 1748;
export const SLOT_COUNT = 4;
export const TOTAL_SHOTS = 8;
