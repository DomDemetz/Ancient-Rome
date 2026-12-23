/**
 * Who and what of the connections graph has a full record elsewhere in the
 * atlas: a page with a text, a picture and facts. There is one page for each,
 * and what the graph knows ("Connected to") stands on it.
 */
type Entry = [layer: string, id: string]

const EMPERORS =
  'augustus tiberius caligula nero vespasian titus trajan hadrian marcus-aurelius commodus ' +
  'septimius-severus diocletian romulus-augustulus'

const PEOPLE = {
  'scipio-africanus': 'Q2253',
  'gaius-marius': 'Q177975',
  sulla: 'Q483783',
  'julius-caesar': 'Q1048',
  cicero: 'Q1541',
  'mark-antony': 'Q51673',
  cleopatra: 'Q635',
  spartacus: 'Q83406',
  hannibal: 'Q36456',
  'cato-the-elder': 'Q180081',
  'marcus-brutus': 'Q172248',
  virgil: 'Q1398',
}

const PLACES = {
  rome: 'pl-423025',
  carthage: 'pl-314921',
  alexandria: 'pl-727070',
  athens: 'pl-579885',
  constantinople: 'pl-520998',
  pompeii: 'pl-433032',
  jerusalem: 'pl-900004',
  londinium: 'pl-79574',
  massilia: 'pl-148127',
  syracuse: 'pl-462503',
  antioch: 'pl-900003',
  ravenna: 'pl-393480',
  mediolanum: 'pl-383706',
  brundisium: 'pl-442509',
  hispalis: 'pl-256210',
}

const all = (layer: string, ids: Record<string, string>) =>
  Object.entries(ids).map(([entity, id]): [string, Entry] => [entity, [layer, id]])

export const ENTITY_RECORDS: ReadonlyMap<string, Entry> = new Map([
  ...EMPERORS.split(' ').map((id): [string, Entry] => [id, ['emperors', id]]),
  ...all('emperors', { constantine: 'constantine-i', theodosius: 'theodosius-i' }),
  ...all('people', PEOPLE),
  ...all('crossref', { ...PLACES, colosseum: 'amphitheater:flavian-amphitheater' }),
  ...all('knowledge-features', { 'battle-of-actium': 'battle:battle-of-actium' }),
])

/** The other way: whose connections stand on this record's page. */
const entityByRecord = new Map([...ENTITY_RECORDS].map(([entity, [, id]]) => [id, entity]))
export const entityOfRecord = (id: string): string | null => entityByRecord.get(id) ?? null
