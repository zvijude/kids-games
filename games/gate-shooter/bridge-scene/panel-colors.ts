/** What a panel is painted in: blue adds, red takes, and violet is the one that is shot at. */
export type PanelColors = {
  /** The parts around the face, from light to dark. */
  flat: readonly [string, string, string];
  /** The face from its top down. The middle one is its main colour: soldier-look-by-power.test.ts measures it. */
  shine: readonly [string, string, string];
  frame: string;
};

export const PANEL_COLORS = {
  plus: {
    flat: ['#7cc4ff', '#2f8ff5', '#1763c9'],
    shine: ['#6fbcff', '#3b9bff', '#1b74ea'],
    frame: 'rgb(160 215 255 / 0.75)',
  },
  red: {
    flat: ['#ff9a8c', '#ef4136', '#a81c18'],
    shine: ['#ff8a7c', '#f54b3f', '#cf241e'],
    frame: 'rgb(255 200 190 / 0.75)',
  },
  shootable: {
    flat: ['#c9a6ff', '#7a3fe6', '#4a1f9e'],
    shine: ['#a877ff', '#8147f0', '#5626bd'],
    frame: 'rgb(220 200 255 / 0.75)',
  },
} as const satisfies Record<string, PanelColors>;
