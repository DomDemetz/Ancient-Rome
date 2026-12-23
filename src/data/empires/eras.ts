/** Era buckets of the empires data, shared by the loader and
 *  scripts/pack-shapes.ts. A shape spanning a boundary lives in every bucket
 *  it overlaps; merge with dedupeEmpires. */
export const EMPIRE_ERAS: Array<[number, number]> = [
  [-3700, -800],
  [-800, 0],
  [0, 500],
  [500, 1000],
  [1000, 1500],
  [1500, 1800],
  [1800, 2025],
]
