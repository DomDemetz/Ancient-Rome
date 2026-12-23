/** The source took one word out of each biography, in any language and not
 *  always an occupation ("killed", "wife_of", "thron"). Only what a person can
 *  be is shown, the rest is left out. */
const ROLES = new Set(
  (
    'abbot apostle architect aristocrat astronomer author biographer bishop botanist cartographer ' +
    'chamberlain charioteer chemist cleric commander consul dancer deacon diplomat emperor empress ' +
    'engineer essayist explorer geographer governor grammarian hermit historian king lawyer ' +
    'legislator lexicographer linguist martyr mathematician mercenary minister missionary monarch ' +
    'monk noble nun officer orator painter philologist philosopher physician playwright poet ' +
    'politician pope preacher prefect prelate presbyter priest prince princess prophet queen rabbi ' +
    'reformer regent rhetorician ruler saint scholar sculptor senator soldier sovereign statesman ' +
    'storyteller teacher theologian warlord wrestler writer'
  ).split(' '),
)
const TRANSLATED: Record<string, string> = {
  militar: 'soldier',
  army: 'soldier',
  statesperson: 'statesman',
  imperatore: 'emperor',
  imperatrice: 'empress',
  roi: 'king',
  bhikkhu: 'monk',
  tribal_chief: 'tribal chief',
  war_chief: 'war chief',
}

export function roleOf({ role }: { role: string }): string | null {
  const word = TRANSLATED[role] ?? (ROLES.has(role) ? role : null)
  return word && word[0]!.toUpperCase() + word.slice(1)
}
