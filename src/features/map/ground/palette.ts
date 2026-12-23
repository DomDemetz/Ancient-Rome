/** The ground's own colors — one place, shared by land and water. */
export const GROUND = {
  sea: '#33495a',
  /** strokes inside the coast, widest first: [css px, color] */
  shallows: [
    [14, 'rgba(126, 164, 178, 0.10)'],
    [8, 'rgba(126, 164, 178, 0.12)'],
    [3.5, 'rgba(150, 186, 196, 0.16)'],
  ] as Array<[number, string]>,
  coast: 'rgba(16, 20, 22, 0.75)',
  coastWidth: 0.9,
  river: '#54768a',
  /** with the Rivers & Lakes layer on */
  riverLit: '#6aa9cf',
} as const
