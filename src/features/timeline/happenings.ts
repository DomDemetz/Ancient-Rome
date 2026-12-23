/**
 * What happened: one line for the year the timeline stands at or runs through.
 * The map shows the empire grow and break; this says why.
 *
 * Only dates that no handbook disputes. Weight 1 is what a run at full speed
 * has time for, 2 is there for whoever plays slowly or drags.
 */
export interface Happening {
  year: number
  text: string
  at: [lat: number, lng: number]
  weight: 1 | 2
  /** the step of a story that tells it */
  story?: [id: string, step: number]
  /** or the page of the battle */
  battle?: string
}

const ROME: [number, number] = [41.89, 12.49]
const CONSTANTINOPLE: [number, number] = [41.01, 28.97]
const CARTHAGE: [number, number] = [36.85, 10.32]

const h = (
  year: number,
  weight: 1 | 2,
  at: [number, number],
  text: string,
  more: Pick<Happening, 'story' | 'battle'> = {},
): Happening => ({ year, weight, at, text, ...more })

const conquest = (step: number) => ({ story: ['the-conquest', step] as [string, number] })
const republic = (step: number) => ({ story: ['fall-of-the-republic', step] as [string, number] })
const fall = (step: number) => ({ story: ['the-fall', step] as [string, number] })
const long = (step: number) => ({
  story: ['byzantium-the-long-twilight', step] as [string, number],
})
const walls = (step: number) => ({ story: ['second-rome', step] as [string, number] })
const powers = (step: number) => ({
  story: ['rome-among-the-powers', step] as [string, number],
})
const gods = (step: number) => ({ story: ['gods-of-rome', step] as [string, number] })

export const CHRONICLE: Happening[] = [
  h(-753, 1, ROME, 'Romulus founds Rome, so the legend says', conquest(0)),
  h(-509, 1, ROME, 'The Romans drive out their last king', gods(0)),
  h(-396, 2, [42.02, 12.4], 'Rome takes Veii, its rich neighbor', { battle: 'battle-of-veii' }),
  h(-390, 2, ROME, 'Gauls plunder Rome', { battle: 'battle-of-the-allia' }),
  h(-338, 2, [41.72, 12.69], 'The cities of Latium become Roman'),
  h(-312, 2, [41.6, 12.75], 'Appius Claudius begins the Via Appia', {
    story: ['engineering-a-civilization', 0],
  }),
  h(-272, 1, [40.47, 17.24], 'Tarentum surrenders, and the south of Italy with it', conquest(1)),
  h(-264, 2, [38.19, 15.55], 'The first war with Carthage begins, over Sicily', powers(0)),
  h(-241, 2, [37.9, 12.4], 'Sicily becomes the first Roman province'),
  h(-218, 1, [45.1, 6.9], 'Hannibal crosses the Alps', conquest(2)),
  h(-216, 2, [41.3, 16.13], 'Hannibal destroys a Roman army at Cannae', {
    battle: 'battle-of-cannae',
  }),
  h(-202, 1, [36.12, 9.28], 'Scipio beats Hannibal at Zama', { battle: 'battle-of-zama' }),
  h(-168, 2, [40.37, 22.61], 'The kingdom of Macedonia ends at Pydna', {
    battle: 'battle-of-pydna',
  }),
  h(-146, 1, CARTHAGE, 'Rome destroys Carthage and Corinth in one year', conquest(3)),
  h(-133, 2, [39.13, 27.18], 'The last king of Pergamum leaves his kingdom to Rome'),
  h(-101, 2, [45.32, 8.42], 'Marius stops the Cimbri in the Po valley', republic(1)),
  h(-91, 2, [42.12, 13.84], "Rome's allies in Italy rise up to become citizens"),
  h(-88, 2, ROME, 'Sulla marches on Rome with his own legions', republic(2)),
  h(-73, 2, [41.09, 14.25], "Spartacus breaks out of a gladiators' school in Capua"),
  h(-64, 2, [36.2, 36.16], 'Pompey makes Syria a province'),
  h(-53, 2, [36.87, 39.03], 'The Parthians destroy the army of Crassus', powers(1)),
  h(-52, 1, [47.54, 4.5], 'Vercingetorix surrenders to Caesar at Alesia', conquest(4)),
  h(-49, 2, [44.09, 12.4], 'Caesar crosses the Rubicon', republic(3)),
  h(-44, 1, ROME, 'Caesar is stabbed at a meeting of the Senate', republic(4)),
  h(-31, 1, [38.93, 20.74], 'Octavian beats Antony and Cleopatra at Actium', republic(5)),
  h(-30, 2, [31.2, 29.91], 'Cleopatra dies, and Egypt becomes Roman'),
  h(-27, 1, ROME, 'Octavian takes the name Augustus', republic(6)),
  h(9, 1, [52.41, 8.13], 'Three legions are wiped out in the Teutoburg Forest', {
    battle: 'battle-of-the-teutoburg-forest',
  }),
  h(14, 2, [40.93, 14.53], 'Augustus dies at Nola'),
  h(43, 1, [51.29, 1.33], 'Claudius invades Britain', conquest(5)),
  h(64, 2, ROME, 'Fire destroys much of Rome under Nero', { story: ['one-city', 4] }),
  h(70, 2, [31.78, 35.23], 'Titus takes Jerusalem and burns the Temple', {
    battle: 'siege-of-jerusalem',
  }),
  h(79, 1, [40.82, 14.43], 'Vesuvius buries Pompeii and Herculaneum', {
    story: ['pompeii', 6],
  }),
  h(80, 2, ROME, 'Titus opens the Colosseum', { story: ['engineering-a-civilization', 2] }),
  h(106, 2, [45.52, 22.79], 'Trajan makes Dacia and its gold mines a province'),
  h(117, 1, [36.27, 32.28], 'Trajan dies, with the empire at its largest', conquest(6)),
  h(122, 2, [55.02, -2.3], 'Hadrian has a wall built across Britain'),
  h(135, 2, [31.73, 35.14], 'The last great revolt in Judaea is put down'),
  h(165, 1, [33.09, 44.52], 'The army brings a plague home from the Tigris'),
  h(180, 2, [48.21, 16.37], 'Marcus Aurelius dies in his war on the Danube'),
  h(193, 2, ROME, 'Five men are emperor or claim to be, in one year'),
  h(212, 1, ROME, 'Caracalla makes the free people of the empire citizens'),
  h(235, 2, [50, 8.27], 'Soldiers kill their emperor, and fifty years of crisis begin'),
  h(260, 1, [37.15, 38.8], 'The Persians take the emperor Valerian prisoner', powers(3)),
  h(272, 2, [34.55, 38.27], 'Aurelian defeats Zenobia of Palmyra', fall(0)),
  h(293, 1, [40.77, 29.92], 'Diocletian divides the work among four emperors', fall(1)),
  h(312, 1, [41.94, 12.47], 'Constantine wins at the Milvian Bridge', {
    battle: 'battle-of-the-milvian-bridge',
  }),
  h(313, 2, [45.46, 9.19], 'Christians may worship freely', gods(5)),
  h(330, 1, CONSTANTINOPLE, 'Constantine opens his new capital on the Bosporus', fall(2)),
  h(363, 2, [34.2, 43.87], 'Julian dies on the retreat from Persia', {
    battle: 'battle-of-samarra',
  }),
  h(378, 1, [41.68, 26.56], 'Goths kill the emperor Valens at Adrianople', {
    battle: 'battle-of-adrianople',
  }),
  h(395, 1, [45.46, 9.19], 'Theodosius dies, and his two sons divide the empire', fall(3)),
  h(406, 2, [50, 8.27], 'Vandals, Alans and Suebi cross the Rhine'),
  h(410, 1, ROME, 'The Goths plunder Rome', fall(4)),
  h(439, 2, CARTHAGE, 'The Vandals take Carthage', fall(5)),
  h(451, 2, [48.95, 4.35], 'Attila is turned back in Gaul', powers(4)),
  h(455, 2, ROME, 'The Vandals plunder Rome for two weeks', fall(5)),
  h(476, 1, [44.42, 12.2], 'The last emperor in Italy is sent into retirement', fall(6)),
  h(532, 2, CONSTANTINOPLE, 'A riot in the circus burns down half of Constantinople', walls(3)),
  h(533, 1, CARTHAGE, 'Belisarius takes Africa back from the Vandals', long(1)),
  h(537, 2, CONSTANTINOPLE, 'Hagia Sophia is finished', walls(3)),
  h(541, 1, [31.04, 32.55], 'The plague lands in Egypt'),
  h(568, 2, [46.09, 13.43], 'The Lombards enter Italy'),
  h(626, 2, CONSTANTINOPLE, 'Avars and Persians besiege Constantinople together'),
  h(636, 1, [32.72, 35.98], 'The Arabs win at the Yarmuk, and Syria is lost', long(2)),
  h(642, 2, [31.2, 29.91], 'Alexandria is handed over to the Arabs', long(2)),
  h(698, 2, CARTHAGE, 'Carthage falls to the Arabs'),
  h(717, 1, CONSTANTINOPLE, 'An Arab army and fleet besiege Constantinople for a year', long(3)),
  h(800, 1, ROME, 'The pope crowns Charlemagne emperor in Rome'),
  h(843, 2, CONSTANTINOPLE, 'Icons are allowed in the churches again'),
  h(969, 2, [36.2, 36.16], 'The Byzantines take Antioch back'),
  h(1018, 1, [41.11, 20.8], 'Basil II ends the Bulgarian empire', long(4)),
  h(1054, 2, CONSTANTINOPLE, 'The churches of Rome and Constantinople part'),
  h(1071, 1, [39.15, 42.54], 'The Turks take the emperor prisoner at Manzikert', long(5)),
  h(1096, 2, CONSTANTINOPLE, 'The First Crusade arrives at Constantinople'),
  h(1176, 2, [38.03, 31.16], 'The Turks trap the army at Myriokephalon', {
    battle: 'battle-of-myriokephalon-1176',
  }),
  h(1204, 1, CONSTANTINOPLE, 'Crusaders plunder Constantinople', walls(7)),
  h(1261, 1, CONSTANTINOPLE, 'The Byzantines win Constantinople back', long(7)),
  h(1347, 2, CONSTANTINOPLE, 'The Black Death reaches Constantinople'),
  h(1354, 1, [40.41, 26.67], 'The Ottomans settle in Europe, at Gallipoli', powers(7)),
  h(1402, 2, [39.94, 32.86], 'Timur beats the Ottomans: fifty more years for Constantinople'),
  h(1453, 1, CONSTANTINOPLE, 'Constantinople falls to Mehmed II', walls(8)),
]

/** For how many years after it a happening still speaks for the map. */
const LASTS = 25
/** How long a line stands while the years run: long enough to be read. */
export const READING_MS = 1700

/** What the year stands for when the timeline rests or is dragged. */
export function lastBefore(year: number): Happening | null {
  let found: Happening | null = null
  for (const e of CHRONICLE) {
    if (e.year > year) break
    // two in one year: the weightier
    if (found?.year === e.year && found.weight < e.weight) continue
    found = e
  }
  return found && year - found.year <= LASTS ? found : null
}

/**
 * What to say next while the timeline runs. A line stays until it has been
 * read; then comes the weightiest thing the years have passed since, and of
 * equals the latest.
 */
export function nextWhilePlaying(
  shown: Happening | null,
  shownForMs: number,
  year: number,
): Happening | null {
  if (shown && shown.year <= year && shownForMs < READING_MS) return shown
  const after = shown && shown.year <= year ? shown.year : year - LASTS
  const passed = CHRONICLE.filter((e) => e.year > after && e.year <= year)
  const next = passed.sort((a, b) => a.weight - b.weight || b.year - a.year)[0]
  if (next) return next
  // nothing new: the old line stays while it still has to do with the map
  return shown && shown.year <= year && year - shown.year <= 4 * LASTS ? shown : null
}
