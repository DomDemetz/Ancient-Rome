/** A crisis, a tetrarchy or a year with five emperors is no dynasty. */
export const dynastyLabel = (d: string) =>
  /Crisis|Tetrarchy|Year of|Final/.test(d) ? d : `${d} dynasty`
