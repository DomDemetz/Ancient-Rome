import { useMemo } from 'react'
import type { PlaceNode } from '@/data/places'
import { useStories } from '@/features/stories/storyMode'
import { stepsAbout } from '@/features/stories/stepsAbout'
import { formatYear } from '@/lib/geo'
import { Section } from './DetailShell'

const FIRST = 4

export function InStories({ place, title }: { place: PlaceNode; title: string }) {
  const { enter } = useStories()
  const steps = useMemo(
    () =>
      stepsAbout(
        [...new Set([title, place.name, ...(place.ancient ? [place.ancient[0]] : [])])],
        place,
      ),
    [place, title],
  )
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
