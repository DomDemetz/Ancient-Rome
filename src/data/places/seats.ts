/**
 * Where the governors sat, and the late emperors: the cities a map of the empire
 * has to name whatever their size. By population alone the opening view named
 * nobody in Britain, on the Rhine and in most of Spain.
 *
 * The years only steer which names the map picks; they are not shown. Capitals
 * by the provinces of Trajan's time, the later divisions where there is a gap.
 */
export interface Seat {
  from: number
  to: number
  /** the province, for the line under the name; left out where the seat moved on */
  of?: string
}

export const SEATS: Record<string, Seat> = {
  // Syracuse
  'pl-462503': { from: -212, to: 640, of: 'Sicily' },
  // Cagliari
  'pl-471899': { from: -227, to: 640, of: 'Sardinia and Corsica' },
  // Cartagena
  'pl-265849': { from: -209, to: -27 },
  // Cordoba
  'pl-256128': { from: -150, to: 400, of: 'Baetica' },
  // Tarraco
  'pl-246349': { from: -27, to: 470, of: 'Hispania Tarraconensis' },
  // Merida
  'pl-256155': { from: -16, to: 470, of: 'Lusitania' },
  // Narbonne
  'pl-246347': { from: -118, to: 460, of: 'Gallia Narbonensis' },
  // Lyon
  'pl-167717': { from: -27, to: 430, of: 'Gallia Lugdunensis' },
  // Bordeaux
  'pl-138248': { from: 100, to: 418, of: 'Gallia Aquitania' },
  // Reims
  'pl-108945': { from: 18, to: 430, of: 'Gallia Belgica' },
  // Trier
  'pl-108894': { from: 290, to: 395 },
  // Cologne
  'pl-108751': { from: 85, to: 459, of: 'Germania Inferior' },
  // Mainz
  'pl-109169': { from: 85, to: 406, of: 'Germania Superior' },
  // Camulodunum
  'pl-79393': { from: 43, to: 60 },
  // London
  'pl-79574': { from: 60, to: 410, of: 'Britannia' },
  // Eburacum
  'pl-89175': { from: 213, to: 410, of: 'Britannia Inferior' },
  // Augsburg
  'pl-900032': { from: 120, to: 430, of: 'Raetia' },
  // Virunum
  'pl-197583': { from: 45, to: 400, of: 'Noricum' },
  // Carnuntum
  'pl-128384': { from: 106, to: 433, of: 'Pannonia Superior' },
  // Budapest
  'pl-197130': { from: 106, to: 400, of: 'Pannonia Inferior' },
  // Sirmium
  'dare-10865': { from: 293, to: 441, of: 'Pannonia Secunda' },
  // Salona
  'pl-197488': { from: 9, to: 614, of: 'Dalmatia' },
  // Sarmizegetusa
  'dare-19910': { from: 110, to: 271, of: 'Dacia' },
  // Viminacium
  'pl-207549': { from: 86, to: 441, of: 'Moesia Superior' },
  // Tomis
  'dare-21389': { from: 290, to: 600, of: 'Scythia' },
  // Marcianopolis
  'pl-216878': { from: 290, to: 600, of: 'Moesia Secunda' },
  // Heraclea (Thracia)
  'pl-511357': { from: 46, to: 640, of: 'Thracia' },
  // Sofia
  'pl-900050': { from: 271, to: 440, of: 'Dacia Mediterranea' },
  // Thessalonica
  'pl-491741': { from: -146, to: 640, of: 'Macedonia' },
  // Corinth
  'pl-900000': { from: -27, to: 640, of: 'Achaia' },
  // Gortyna
  'pl-589796': { from: -67, to: 640, of: 'Crete and Cyrene' },
  // Ephesus
  'pl-900001': { from: -29, to: 640, of: 'Asia' },
  // Nicomedia
  'pl-511337': { from: -29, to: 640, of: 'Bithynia and Pontus' },
  // Ankara
  'pl-619103': { from: -25, to: 640, of: 'Galatia' },
  // Tarsus
  'pl-900007': { from: -67, to: 640, of: 'Cilicia' },
  // Caesarea
  'pl-629035': { from: 17, to: 640, of: 'Cappadocia' },
  // Antioch
  'pl-900003': { from: -64, to: 637, of: 'Syria' },
  // Caesarea Maritima
  'pl-678401': { from: 6, to: 640, of: 'Judaea' },
  // Bostra
  'dare-21117': { from: 106, to: 634, of: 'Arabia' },
  // Nisibis
  'pl-874623': { from: 298, to: 363 },
  // Neapaphus
  'dare-22716': { from: -58, to: 346, of: 'Cyprus' },
  // Myra
  'dare-21455': { from: 408, to: 640, of: 'Lycia' },
  // Alexandria
  'pl-727070': { from: -30, to: 641, of: 'Egypt' },
  // Utica
  'dare-21608': { from: -146, to: -27 },
  // Carthage
  'pl-314921': { from: -27, to: 698, of: 'Africa Proconsularis' },
  // Lambaesis
  'pl-334570': { from: 198, to: 300, of: 'Numidia' },
  // Constantine
  'pl-305064': { from: 320, to: 430, of: 'Numidia' },
  // Iol Caesarea
  'pl-295279': { from: 40, to: 430, of: 'Mauretania Caesariensis' },
  // Tingis
  'pl-900011': { from: 40, to: 430, of: 'Mauretania Tingitana' },
  // Milan
  'pl-383706': { from: 286, to: 402 },
  // Ravenna
  'pl-393480': { from: 402, to: 751 },
}

export const isSeat = (id: string, year: number): boolean => {
  const seat = SEATS[id]
  return !!seat && year >= seat.from && year <= seat.to
}
