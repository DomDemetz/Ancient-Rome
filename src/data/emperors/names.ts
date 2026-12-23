const NUMERAL = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii)$/

/** The name everybody knows an emperor by. The early ones are filed under their
 *  full titulature ("Caesar Nerva Traianus Divi Nervae Filius Augustus"); their
 *  id is the common name ("trajan", "theodosius-ii-408"). */
export function commonName(e: { id: string; name: string }): string {
  if (!/Augustus|Germanicus/.test(e.name)) return e.name.replace(/ \(again\)$/, '')
  return e.id
    .replace(/-\d+$/, '')
    .split('-')
    .map((w) =>
      NUMERAL.test(w) ? w.toUpperCase() : w === 'the' ? w : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ')
}
