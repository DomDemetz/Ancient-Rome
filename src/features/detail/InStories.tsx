import { useMemo } from 'react'
import type { PlaceNode } from '@/data/places'
import { useStories } from '@/features/stories/storyMode'
import { stepsAbout, stepsWith } from '@/features/stories/stepsAbout'
import { formatYear } from '@/lib/geo'
import { Section } from './DetailShell'

const FIRST = 4

type Steps = ReturnType<typeof stepsAbout>

/** Where the stories speak of something, by any of its names, or are set in it. */
export function InStories({ names, place }: { names: string[]; place?: PlaceNode }) {
  const said = names.join('|')
  const steps = useMemo(() => stepsAbout(said.split('|'), place), [said, place])
  return <Told steps={steps} />
}

/** Where they speak of somebody. */
export function PersonInStories(who: { name: string; from: number; to: number }) {
  return <Told steps={stepsWith(who.name, who.from, who.to)} />
}

function Told({ steps }: { steps: Steps }) {
  const { enter } = useStories()
  if (steps.length === 0) return null
  return (
    <Section title="In the stories">
      <ul className="-mx-2">
        {steps.slice(0, FIRST).map(({ story, index, step }) => (
          <li key={story.id}>
            <button
              onClick={() => enter(story, index)}
              className="flex w-full items-center gap-3.5 rounded-lg p-2 text-left transition-colors hover:bg-ivory/5"
            >
              <img
                src={`/stories/${story.id}.webp`}
                alt=""
                loading="lazy"
                className="h-14 w-18 shrink-0 rounded-md bg-porphyry-soft object-cover"
              />
              <span className="min-w-0">
                <span className="block text-[15px] leading-snug text-ivory">{step.title}</span>
                <span className="block text-sm text-ivory-dim">
                  {story.title}
                  {step.year !== undefined && `, ${formatYear(step.year)}`}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}
