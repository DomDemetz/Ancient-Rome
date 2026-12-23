/** A period after these ends no sentence: "the eruption of Mt. Vesuvius",
 *  "built by C. Flaminius". I, V and X stay out: "under Theodosius I. The…" */
const ABBREVIATION =
  /(?:^|[\s(])(?:Sts?|Mt|C[mno]|Col|ca?|cf|fl|vol|nos?|pp?|Dr|Mrs?|e\.g|i\.e|lit|approx|(?:[A-Z]\.)*[A-HJ-UWYZ])\.$/

/** What a card shows of a longer text. Twin of first_sentence() in
 *  scripts/lib/prose.py, which cuts the texts of places and sites. */
export function firstSentence(text: string): string {
  for (const m of text.matchAll(/\.\s+(?=[A-ZÀ-ÖØ-ÞĀ-Ž"“‘'(])/g)) {
    const sentence = text.slice(0, m.index + 1)
    if (!ABBREVIATION.test(sentence)) return sentence
  }
  return text
}
