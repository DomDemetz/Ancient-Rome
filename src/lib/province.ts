/** Italy was never a province, and ORBIS has a Greece of its own making. */
const REGIONS: Record<string, string> = {
  Italia: 'Italy',
  Graecia: 'Greece',
  Baleares: 'the Balearic Islands',
}

/** "in the province of Asia", but "in Italy" */
export const inProvince = (province: string): string =>
  REGIONS[province] ?? `the province of ${province}`

export const provinceFact = (province: string): { label: string; value: string } =>
  REGIONS[province]
    ? { label: 'Region', value: REGIONS[province].replace(/^the /, '') }
    : { label: 'Province', value: province }
