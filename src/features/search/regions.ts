/**
 * Lands, rivers, mountains and seas as people type them: none has a record of
 * its own, but the map can go there. Name, other names (Latin and the languages
 * around the Mediterranean), the place to look at, and the zoom that shows it.
 */
type Row = [name: string, also: string, lat: number, lng: number, zoom: number]

const LANDS: Row[] = [
  ['Italy', 'Italia, Italien, Italie', 42.6, 12.8, 6],
  ['Sicily', 'Sicilia, Sizilien, Sicile', 37.55, 14.2, 8],
  ['Sardinia', 'Sardegna, Sardinien, Sardaigne', 40.1, 9.05, 8],
  ['Corsica', 'Corse, Korsika', 42.15, 9.1, 8],
  ['Etruria', 'Tuscany, Toscana, Etruscans', 42.9, 11.5, 8],
  ['Latium', 'Lazio', 41.7, 13.0, 8],
  ['Campania', 'Kampanien', 40.95, 14.6, 8],
  ['Apulia', 'Puglia, Apulien', 41.0, 16.5, 8],
  ['Gaul', 'Gallia, Gallien, France, Francia, Frankreich', 46.8, 2.6, 6],
  ['Aquitania', 'Aquitaine, Aquitanien', 45.0, 0.3, 7],
  ['Belgica', 'Belgium, Gallia Belgica, Belgien, Belgio', 49.8, 4.3, 7],
  ['Britain', 'Britannia, England, Britannien', 52.8, -1.8, 6],
  ['Caledonia', 'Scotland, Schottland, Scozia', 56.8, -4.2, 7],
  ['Hibernia', 'Ireland, Irland, Irlanda', 53.3, -7.8, 7],
  ['Hispania', 'Spain, Spanien, Spagna, España, Iberia', 40.2, -3.7, 6],
  ['Lusitania', 'Portugal, Portogallo', 39.5, -7.7, 7],
  ['Germania', 'Germany, Deutschland', 50.9, 9.6, 6],
  ['Raetia', 'Rhaetia, Rätien, Rezia', 47.3, 10.3, 7],
  ['Helvetia', 'Switzerland, Schweiz, Svizzera, Suisse, Helvetii', 46.9, 7.9, 8],
  ['Noricum', 'Austria, Österreich, Norikum', 47.3, 13.9, 7],
  ['Pannonia', 'Hungary, Ungarn, Ungheria, Pannonien', 46.6, 17.9, 7],
  ['Dalmatia', 'Illyricum, Croatia, Kroatien, Croazia, Dalmatien, Dalmazia', 43.9, 17.0, 7],
  ['Dacia', 'Romania, Rumänien, Dakien', 45.9, 23.8, 7],
  ['Moesia', 'Serbia, Bulgaria, Mösien, Mesia', 43.4, 23.8, 7],
  ['Thrace', 'Thracia, Thrakien, Tracia', 41.9, 26.0, 7],
  ['Macedonia', 'Makedonien', 40.9, 22.3, 7],
  ['Epirus', 'Albania, Epiro', 39.7, 20.7, 8],
  ['Greece', 'Achaia, Graecia, Griechenland, Grecia, Hellas', 38.5, 22.6, 7],
  ['Crete', 'Creta, Kreta', 35.2, 24.9, 8],
  ['Cyprus', 'Zypern, Cipro', 35.0, 33.1, 8],
  ['Asia Minor', 'Anatolia, Turkey, Kleinasien, Türkei, Anatolien, Turchia', 39.0, 32.5, 6],
  ['Bithynia', 'Bithynien, Bitinia', 40.5, 30.6, 8],
  ['Galatia', 'Galatien, Galazia', 39.6, 32.8, 8],
  ['Cappadocia', 'Kappadokien', 38.6, 35.2, 7],
  ['Cilicia', 'Kilikien', 36.9, 34.6, 8],
  ['Lycia', 'Lykien, Licia', 36.5, 29.8, 8],
  ['Armenia', 'Armenien', 39.8, 43.4, 7],
  ['Syria', 'Syrien, Siria', 35.2, 37.6, 7],
  ['Judaea', 'Judea, Palestine, Israel, Judäa, Giudea, Palaestina', 31.9, 35.0, 8],
  ['Arabia', 'Arabien, Jordan, Arabia Petraea', 30.6, 36.0, 7],
  ['Mesopotamia', 'Iraq, Irak, Mesopotamien', 34.8, 42.3, 6],
  ['Persia', 'Parthia, Iran, Persien, Parthien', 32.8, 52.0, 5],
  ['Egypt', 'Aegyptus, Ägypten, Egitto, Egypte', 28.2, 30.8, 6],
  ['Nubia', 'Kush, Sudan, Nubien', 20.2, 31.4, 6],
  ['Cyrenaica', 'Libya, Libyen, Libia, Kyrenaika', 32.0, 21.8, 7],
  ['Africa', 'Africa Proconsularis, Tunisia, Tunesien, Afrika', 35.2, 9.6, 7],
  ['Numidia', 'Algeria, Algerien, Numidien', 35.7, 6.4, 7],
  ['Mauretania', 'Morocco, Marokko, Marocco, Mauretanien', 34.6, -4.0, 6],
  ['Malta', 'Melita', 35.9, 14.4, 10],
  ['Balearic Islands', 'Baliares, Mallorca, Majorca, Balearen, Baleari', 39.5, 2.8, 8],
]

const RIVERS: Row[] = [
  ['Tiber', 'Tiberis, Tevere', 42.03, 12.6, 9],
  ['Po', 'Padus', 45.05, 10.4, 8],
  ['Arno', 'Arnus', 43.72, 10.9, 9],
  ['Rubicon', 'Rubico, Rubicone, Rubikon', 44.14, 12.35, 11],
  ['Rhine', 'Rhenus, Rhein, Reno, Rhin', 50.0, 7.9, 6],
  ['Danube', 'Danuvius, Donau, Danubio, Ister', 45.0, 20.6, 6],
  ['Moselle', 'Mosella, Mosel', 49.95, 6.95, 8],
  ['Elbe', 'Albis, Elba river', 53.0, 11.2, 7],
  ['Rhône', 'Rhodanus, Rodano', 44.8, 4.8, 7],
  ['Seine', 'Sequana, Senna', 48.9, 2.0, 7],
  ['Loire', 'Liger, Loira', 47.4, 0.7, 7],
  ['Garonne', 'Garumna, Garonna', 44.3, 0.3, 8],
  ['Thames', 'Tamesis, Themse, Tamigi', 51.55, -0.9, 8],
  ['Ebro', 'Iberus, Hiberus', 41.6, -0.9, 7],
  ['Tagus', 'Tajo, Tejo, Tago', 39.7, -6.0, 7],
  ['Guadalquivir', 'Baetis', 37.75, -5.0, 8],
  ['Nile', 'Nilus, Nil, Nilo', 27.2, 31.2, 6],
  ['Euphrates', 'Euphrat, Eufrate', 35.0, 40.4, 6],
  ['Tigris', 'Tigri', 35.2, 43.4, 6],
  ['Jordan River', 'Iordanes, Giordano', 32.2, 35.56, 9],
]

const MOUNTAINS: Row[] = [
  ['Alps', 'Alpes, Alpen, Alpi', 46.4, 9.8, 7],
  ['Apennines', 'Apenninus, Appennini, Apennin', 42.6, 13.3, 7],
  ['Pyrenees', 'Pyrenaei, Pyrenäen, Pirenei', 42.7, 0.7, 7],
  ['Carpathians', 'Karpaten, Carpazi', 46.4, 25.4, 7],
  ['Atlas Mountains', 'Atlas mons, Atlasgebirge', 32.5, -5.0, 7],
]

const SEAS: Row[] = [
  ['Mediterranean', 'Mare Nostrum, Mare Internum, Mittelmeer, Mediterraneo', 36.5, 17.5, 5],
  ['Black Sea', 'Pontus Euxinus, Schwarzes Meer, Mar Nero', 43.4, 34.5, 6],
  ['Adriatic', 'Mare Adriaticum, Adria, Adriatico', 42.9, 15.6, 7],
  ['Aegean', 'Mare Aegaeum, Ägäis, Egeo', 38.5, 25.2, 7],
  ['Red Sea', 'Mare Rubrum, Rotes Meer, Mar Rosso', 23.5, 37.0, 6],
]

export interface Region {
  name: string
  /** what it is, and which layer shows it */
  kind: 'Region' | 'River' | 'Mountains' | 'Sea'
  also: string[]
  lat: number
  lng: number
  zoom: number
}

const rows = (kind: Region['kind'], list: Row[]): Region[] =>
  list.map(([name, also, lat, lng, zoom]) => ({
    name,
    kind,
    also: also.split(', '),
    lat,
    lng,
    zoom,
  }))

export const REGIONS: Region[] = [
  ...rows('Region', LANDS),
  ...rows('River', RIVERS),
  ...rows('Mountains', MOUNTAINS),
  ...rows('Sea', SEAS),
]
