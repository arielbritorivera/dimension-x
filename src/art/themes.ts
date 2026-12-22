import type { ThemeId } from '../content/campaign';
import type { Skin } from './foes';

export type GroundStyle = 'rock' | 'metal' | 'crystal' | 'ice' | 'flesh' | 'tech' | 'void';
/** Todo lo que define el aspecto de una dimensión está en esta tabla. */
export interface Theme {
  sky: [number, number, number]; far: number; mid: number; near: number; haze: number;
  ground: number; top: number; accent: number; style: GroundStyle;
  /** Luz ambiente que multiplica la escena: cuanto más oscura, más mandan las luces. */
  ambient: number; hazard: number; hazardTop: number; wall: number;
  weather: 'spores' | 'rain' | 'dust' | 'sparks' | 'sand' | 'snow' | 'embers' | 'bubbles' | 'stars' | 'glyphs';
  skin: Skin; rays: number; song: string;
}

export const THEMES: Record<ThemeId, Theme> = {
  jungle: { sky: [0x0c2331, 0x1f5a55, 0xe0a75a], far: 0x2b6a63, mid: 0x174840, near: 0x0b2a28, haze: 0xffc77a, ground: 0x54402f, top: 0x5f9a3c, accent: 0xffb454, style: 'rock', ambient: 0x9aa0b4, hazard: 0x7a5030, hazardTop: 0xff8a3a, wall: 0x1b2a22, weather: 'spores', skin: { armor: 0x8f5a3a, cloth: 0x4a4a30, light: 0xffa03a, rim: 0xffd28a }, rays: 0xffd9a0, song: 'jungle' },
  neon: { sky: [0x0a0820, 0x2a1350, 0xd02f7a], far: 0x2c1f5a, mid: 0x1a1440, near: 0x0c0a22, haze: 0xff3f9a, ground: 0x2c3148, top: 0x5a6488, accent: 0x35e0ff, style: 'tech', ambient: 0x7f80b8, hazard: 0x2a1a55, hazardTop: 0xff3f9a, wall: 0x141230, weather: 'rain', skin: { armor: 0x3f5f9a, cloth: 0x242848, light: 0xff3f8a, rim: 0x35e0ff }, rays: 0xff5fb0, song: 'neon' },
  crystal: { sky: [0x05060f, 0x0c1a35, 0x1c4a6e], far: 0x14305a, mid: 0x0e2145, near: 0x070f26, haze: 0x2f9ad0, ground: 0x32385c, top: 0x6a7cc0, accent: 0x7af0ff, style: 'crystal', ambient: 0x343c66, hazard: 0x4a3ab0, hazardTop: 0xb88aff, wall: 0x0d1228, weather: 'dust', skin: { armor: 0x4a6ab0, cloth: 0x2c2a5a, light: 0x8af0ff, rim: 0x9a7aff }, rays: 0x5ad0ff, song: 'crystal' },
  iron: { sky: [0x100c12, 0x38202a, 0xb0502e], far: 0x4a2a2e, mid: 0x2c1c24, near: 0x160f16, haze: 0xff8a4a, ground: 0x4a4650, top: 0x8c8790, accent: 0xffb03a, style: 'metal', ambient: 0x8a8090, hazard: 0x5a2a1a, hazardTop: 0xff6a2a, wall: 0x1f1a22, weather: 'sparks', skin: { armor: 0x8a3f38, cloth: 0x35303c, light: 0xffb03a, rim: 0xff9a5a }, rays: 0xffa060, song: 'iron' },
  desert: { sky: [0x2a1a4a, 0xa04a5a, 0xffc06a], far: 0xa85a55, mid: 0x7a3f48, near: 0x44243a, haze: 0xffd090, ground: 0x8a5a3c, top: 0xd89a56, accent: 0x5ae0d0, style: 'rock', ambient: 0xb8a4a8, hazard: 0x5a3028, hazardTop: 0xff9a4a, wall: 0x33202c, weather: 'sand', skin: { armor: 0xb08a5a, cloth: 0x5a4038, light: 0x5ae0d0, rim: 0xffdca0 }, rays: 0xffe0b0, song: 'desert' },
  frozen: { sky: [0x0c1c3c, 0x3a6a9a, 0xc4e8f4], far: 0x5f94ba, mid: 0x3a6a94, near: 0x1a3a5e, haze: 0xd8f4ff, ground: 0x3f5f86, top: 0xd4eefa, accent: 0x9ae8ff, style: 'ice', ambient: 0x7084ac, hazard: 0x5a8ab8, hazardTop: 0xdff8ff, wall: 0x182c48, weather: 'snow', skin: { armor: 0x9ab8d0, cloth: 0x3a5070, light: 0x5af0ff, rim: 0xffffff }, rays: 0xe0f8ff, song: 'frozen' },
  inferno: { sky: [0x12060a, 0x4a1010, 0xff5a1a], far: 0x5a1c16, mid: 0x34100f, near: 0x18080a, haze: 0xff6a1a, ground: 0x40302f, top: 0x7a5548, accent: 0xff8a2a, style: 'metal', ambient: 0xa88a86, hazard: 0xff5a10, hazardTop: 0xffd25a, wall: 0x200f10, weather: 'embers', skin: { armor: 0x5a4a4a, cloth: 0x3a2024, light: 0xff7a1f, rim: 0xff8a3a }, rays: 0xff7a2a, song: 'inferno' },
  lab: { sky: [0x061210, 0x12382e, 0x4a9a5a], far: 0x1c4a40, mid: 0x12322e, near: 0x081a1a, haze: 0x8aff7a, ground: 0x3a4a4c, top: 0x86a09a, accent: 0xa6ff4a, style: 'tech', ambient: 0x7c9490, hazard: 0x3f8a1a, hazardTop: 0xc8ff4a, wall: 0x112422, weather: 'bubbles', skin: { armor: 0x6a8a7a, cloth: 0x35454a, light: 0xb6ff3a, rim: 0xa6ff8a }, rays: 0x9aff8a, song: 'lab' },
  orbit: { sky: [0x03040c, 0x0a1030, 0x2a3a7a], far: 0x26386e, mid: 0x1a2650, near: 0x0c1330, haze: 0x5a8aff, ground: 0x4a5470, top: 0xaab8d8, accent: 0xffd24a, style: 'tech', ambient: 0x8890b8, hazard: 0x2a4ab0, hazardTop: 0x7ac8ff, wall: 0x121a34, weather: 'stars', skin: { armor: 0xa8b4d0, cloth: 0x35406a, light: 0xffc83a, rim: 0x7aa8ff }, rays: 0x8ab0ff, song: 'orbit' },
  void: { sky: [0x06030f, 0x240f4a, 0x8a2f9a], far: 0x3a1f6e, mid: 0x241350, near: 0x10082a, haze: 0xc05aff, ground: 0x2c2050, top: 0x8a6ad8, accent: 0xff4fc0, style: 'void', ambient: 0x7c70a8, hazard: 0x6a1f9a, hazardTop: 0xff5ad0, wall: 0x140b2c, weather: 'glyphs', skin: { armor: 0x8a7ab8, cloth: 0x2a1f4a, light: 0xff4fc0, rim: 0xb06bff }, rays: 0xc88aff, song: 'void' },
  glitch: { sky: [0x020604, 0x06180e, 0x1a5a34], far: 0x0f3a24, mid: 0x0a2818, near: 0x05140c, haze: 0x5aff9a, ground: 0x10281c, top: 0x5aff8a, accent: 0xff3fa4, style: 'void', ambient: 0x88a890, hazard: 0x8a1f4a, hazardTop: 0xff3fa4, wall: 0x06140c, weather: 'glyphs', skin: { armor: 0x2f7a4f, cloth: 0x12301f, light: 0xff3fa4, rim: 0x9dff4a }, rays: 0x5aff9a, song: 'glitch' },
};
