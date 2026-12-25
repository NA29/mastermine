export type ThemeId = 'chart' | 'night' | 'reef' | 'sonar';

export interface Theme {
  id: ThemeId;
  name: string;
  dark: boolean;
  /** Water colour looking up, level and down. */
  water: [string, string, string];
  contour: string;
  contourAlpha: number;
  cube: string;
  cubeShade: string;
  sun: string;
  sunPower: number;
  ambient: number;
  caustic: number;
  rim: string;
  rimPower: number;
  fog: number;
  flag: string;
  flagInk: string;
  glow: string;
  safe: string;
  danger: string;
  mine: string;
  pearl: string;
  bubble: string;
  /** Number colours for 1..8, then the colour for anything higher. */
  numbers: string[];
  halo: string;
}

export const THEMES: Record<ThemeId, Theme> = {
  chart: {
    id: 'chart', name: 'Chart', dark: false,
    water: ['#e9f5f6', '#bfe0e8', '#8cc3d3'], contour: '#2f7f9b', contourAlpha: 0.2,
    cube: '#f3d9a2', cubeShade: '#a86f4a', sun: '#fff6df', sunPower: 0.86, ambient: 0.52, caustic: 0.16,
    rim: '#ffffff', rimPower: 0.28, fog: 0.42,
    flag: '#c2257f', flagInk: '#fff4fa', glow: '#ffffff', safe: '#19a88b', danger: '#d3222f',
    mine: '#233542', pearl: '#fff3dc', bubble: '#ffffff',
    numbers: ['#1763c6', '#0f7d47', '#cf2b22', '#5a35ad', '#a13c06', '#087a86', '#26323b', '#8d1f70', '#3a2a22'], halo: '#f6fbfc',
  },
  night: {
    id: 'night', name: 'Night watch', dark: true,
    water: ['#1c4a5e', '#0d2a3b', '#061621'], contour: '#7fd0dc', contourAlpha: 0.09,
    cube: '#7fa3ad', cubeShade: '#15384a', sun: '#e6f6ff', sunPower: 0.8, ambient: 0.46, caustic: 0.2,
    rim: '#c5f1ff', rimPower: 0.3, fog: 0.5,
    flag: '#ff7a45', flagInk: '#2a0f05', glow: '#eafcff', safe: '#4fe3b4', danger: '#ff4a4a',
    mine: '#10171c', pearl: '#ffe9b8', bubble: '#bfeaf5',
    numbers: ['#7cc4ff', '#7fe3a0', '#ff9184', '#c6adff', '#ffb765', '#6fe6e4', '#ffffff', '#ff9fdc', '#ffe9c9'], halo: '#071c29',
  },
  reef: {
    id: 'reef', name: 'Reef', dark: false,
    water: ['#d8f7ea', '#7fd8cb', '#2c9fa6'], contour: '#0b6d78', contourAlpha: 0.16,
    cube: '#ff9d80', cubeShade: '#a42e55', sun: '#fff3d9', sunPower: 0.84, ambient: 0.52, caustic: 0.24,
    rim: '#fff2dd', rimPower: 0.34, fog: 0.4,
    flag: '#2a2f86', flagInk: '#ffe36e', glow: '#fff6d8', safe: '#0c8f7a', danger: '#b3123c',
    mine: '#2b2148', pearl: '#fff0d2', bubble: '#ffffff',
    numbers: ['#1450b8', '#0a6a3c', '#b81d2f', '#5b2a9d', '#8c3b00', '#075f73', '#1f2a33', '#8b1467', '#33241c'], halo: '#eafff8',
  },
  sonar: {
    id: 'sonar', name: 'Sonar', dark: true,
    water: ['#0c1f16', '#071510', '#030a07'], contour: '#42ff9c', contourAlpha: 0.13,
    cube: '#2f7d57', cubeShade: '#06251a', sun: '#d5ffe6', sunPower: 0.78, ambient: 0.42, caustic: 0.06,
    rim: '#7dffb9', rimPower: 0.6, fog: 0.62,
    flag: '#ffc53d', flagInk: '#231700', glow: '#eafff2', safe: '#9dffcb', danger: '#ff5a3d',
    mine: '#04110b', pearl: '#fff2b0', bubble: '#7dffb9',
    numbers: ['#8dffc4', '#d4ff7a', '#ffd166', '#ffa95e', '#ff8a6b', '#8ff5ff', '#ffffff', '#ffb0e4', '#ffffff'], halo: '#03120b',
  },
};
