import { describe, expect, it } from 'vitest'
import { stepsAbout, stepsWith } from './stepsAbout'

const storiesOf = (...names: string[]) => stepsAbout(names).map((s) => s.story.id)

describe('the stories that pass through a place', () => {
  it('finds a place by its name', () => {
    expect(storiesOf('Pompeii')).toContain('pompeii')
    expect(storiesOf('Constantinople')).toContain('byzantium-the-long-twilight')
  })

  it('finds a town the story is set in without naming it', () => {
    const steps = stepsAbout(['Constantinople'], { lat: 41.01, lng: 28.98 })
    expect(steps.map((s) => s.story.id)).toContain('second-rome')
  })

  it('finds people in their time, under what the story calls them', () => {
    const steps = (...who: Parameters<typeof stepsWith>) =>
      stepsWith(...who).map((s) => s.step.title)
    expect(steps('Julius Caesar', -100, -44)).toContain('The Rubicon')
    expect(steps('Constantine I', 306, 337)).toContain('The New Rome')
    // Appius Claudius built the road, Tiberius Gracchus wanted the land
    expect(steps('Claudius', 41, 54)).not.toContain('Appius Claudius')
    expect(steps('Tiberius', 14, 37)).toEqual([])
  })

  it('takes whole words only: no Rome in Romeo, no Ost in Ostia', () => {
    expect(storiesOf('Ost')).toEqual([])
    expect(storiesOf('Nowhere (at all)')).toEqual([])
  })
})
