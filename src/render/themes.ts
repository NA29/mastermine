export type ThemeId = 'classic' | 'night' | 'hazard' | 'felt';

export interface Theme {
  id: ThemeId;
  name: string;
  dark: boolean;
  /** The room the block hangs in: ceiling, walls, floor. */
  room: [string, string, string];
  /** Joints between the room's tiles. */
  joint: string;
  jointAlpha: number;
  /** 0 tiles, 1 cloth, 2 tiles with warning tape along the floor, 3 tiles in the dark under one lamp. */
  surface: 0 | 1 | 2 | 3;
  cube: string;
  cubeShade: string;
  sun: string;
  sunPower: number;
  ambient: number;
  rim: string;
  rimPower: number;
  fog: number;
  flag: string;
  flagInk: string;
  glow: string;
  safe: string;
  danger: string;
  mine: string;
  /** The cube with the sunglasses. */
  face: string;
  smoke: string;
  /** Number colours for 1..8, then the colour for anything higher. */
  numbers: string[];
  halo: string;
}

/* Classic is the 1990 colour chart: grey keys on a teal desktop, blue 1, green 2, red 3. The rest are variations on it. */
export const THEMES: Record<ThemeId, Theme> = {
  classic: {
    id: 'classic', name: 'Classic', dark: false,
    room: ['#17928f', '#0b8280', '#066b6b'], joint: '#034f50', jointAlpha: 0.34, surface: 0,
    cube: '#bfc3c6', cubeShade: '#3c464e', sun: '#ffffff', sunPower: 0.76, ambient: 0.4,
    rim: '#ffffff', rimPower: 0.08, fog: 0.2,
    flag: '#e01b24', flagInk: '#ffffff', glow: '#ffffff', safe: '#ffd60a', danger: '#e01b24',
    mine: '#17191b', face: '#ffd60a', smoke: '#2a2e31',
    numbers: ['#1a35c8', '#17702c', '#c4151f', '#23216e', '#6f1a1a', '#0b636c', '#15171a', '#53595e', '#15171a'], halo: '#ffffff',
  },
  night: {
    id: 'night', name: 'Night', dark: true,
    room: ['#202224', '#191b1c', '#121314'], joint: '#000000', jointAlpha: 0.5, surface: 3,
    cube: '#6b7175', cubeShade: '#0e1113', sun: '#ffffff', sunPower: 0.78, ambient: 0.38,
    rim: '#ffffff', rimPower: 0.1, fog: 0.3,
    flag: '#ff3b30', flagInk: '#ffffff', glow: '#ffffff', safe: '#ffd60a', danger: '#ff3b30',
    mine: '#050506', face: '#ffd60a', smoke: '#55595c',
    numbers: ['#8fb8ff', '#7fd58c', '#ff8a80', '#b7abff', '#f2a56b', '#74d6da', '#ffffff', '#b5babe', '#ffffff'], halo: '#0b0c0d',
  },
  hazard: {
    id: 'hazard', name: 'Hazard', dark: false,
    room: ['#ffd21f', '#f9c400', '#e3ab00'], joint: '#a87700', jointAlpha: 0.4, surface: 2,
    cube: '#3a3d40', cubeShade: '#060708', sun: '#fffdf2', sunPower: 0.95, ambient: 0.42,
    rim: '#ffe98a', rimPower: 0.22, fog: 0.08,
    flag: '#e01b24', flagInk: '#ffffff', glow: '#ffffff', safe: '#3fc6ff', danger: '#ff3322',
    mine: '#111213', face: '#ffffff', smoke: '#1b1c1d',
    numbers: ['#8fc0ff', '#7fe08e', '#ff8f85', '#c2b6ff', '#ffb27a', '#74dde2', '#ffffff', '#c3c8cb', '#ffffff'], halo: '#08090a',
  },
  felt: {
    id: 'felt', name: 'Felt', dark: false,
    room: ['#157347', '#0f633b', '#0a4f2e'], joint: '#063a20', jointAlpha: 0.4, surface: 1,
    cube: '#f1ecdf', cubeShade: '#55614f', sun: '#ffffff', sunPower: 0.6, ambient: 0.45,
    rim: '#ffffff', rimPower: 0.05, fog: 0.16,
    flag: '#d3131f', flagInk: '#ffffff', glow: '#fff3a8', safe: '#ffcf1a', danger: '#d3131f',
    mine: '#121414', face: '#ffcf1a', smoke: '#22302a',
    numbers: ['#1a35c8', '#17702c', '#c4151f', '#23216e', '#6f1a1a', '#0b636c', '#15171a', '#53595e', '#15171a'], halo: '#ffffff',
  },
};
