import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { entities, stories } from '@/data'
import { formatYear } from '@/lib/geo'
import { cn } from '@/lib/utils'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { useStories } from './storyMode'

const nameOf = new Map(entities.map((e) => [e.id, e.name]))

/** The story's name and its steps; on a phone the upper edge of the sheet. */
export function StoryHead() {
  const { activeStory: story, stepIndex, goTo, exit } = useStories()
  if (!story) return null
  return (
    <div className="shrink-0 pr-3 pl-5 md:pt-3 md:pl-7">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate font-stone text-lg text-ivory-soft">{story.title}</p>
        <button
          onClick={exit}
          aria-label="Exit story"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-ivory-dim transition-colors hover:bg-porphyry-soft hover:text-ivory"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="flex gap-1 pr-2 md:pr-4">
        {story.steps.map((s, i) => (
          <button
            key={s.id}
            onClick={() => goTo(i)}
            aria-label={`Step ${i + 1}: ${s.title}`}
            aria-current={i === stepIndex ? 'step' : undefined}
            title={s.title}
            className="group flex-1 py-2.5"
          >
            <span
              className={cn(
                'block h-1 rounded-full transition-colors duration-500',
                i <= stepIndex ? 'bg-gold' : 'bg-ivory/15 group-hover:bg-ivory/40',
              )}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

export function StoryText() {
  const { activeStory: story, stepIndex, goTo } = useStories()
  const select = useSelectionStore((s) => s.select)
  const step = story?.steps[stepIndex]
  const last = !!story && stepIndex === story.steps.length - 1

  const text = useRef<HTMLDivElement>(null)
  useEffect(() => {
    text.current?.scrollIntoView({ block: 'start' })
  }, [step])

  // arrow keys turn the pages, unless they are busy on the timeline or the map
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = document.activeElement
      if (at && at !== document.body && !at.closest('[data-story]')) return
      if (e.key === 'ArrowRight' && !last) goTo(stepIndex + 1)
      if (e.key === 'ArrowLeft' && stepIndex > 0) goTo(stepIndex - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stepIndex, last, goTo])

  if (!step) return null
  return (
    <div ref={text} className="px-5 pt-1 pb-5 md:px-7 md:pt-5">
      <div key={step.id} className="animate-fade-up">
        {step.year !== undefined && (
          <p className="text-[15px] text-gold">{formatYear(step.year)}</p>
        )}
        <h2 className="mt-0.5 mb-3 font-stone text-2xl leading-tight text-balance text-ivory md:mb-4 md:text-[2rem]">
          {step.title}
        </h2>
        {step.content.split('\n\n').map((p) => (
          <p key={p} className="mb-4 text-base leading-[1.65] text-pretty text-ivory-soft">
            {p}
          </p>
        ))}
        {step.entityIds && step.entityIds.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {step.entityIds.map((id) => (
              <button
                key={id}
                onClick={() => select(id)}
                className="rounded-full bg-ivory/10 px-3.5 py-2 text-sm text-ivory transition-colors hover:bg-ivory/20"
              >
                {nameOf.get(id) ?? id}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function StoryNav() {
  const { activeStory: story, stepIndex, goTo, enter } = useStories()
  if (!story) return null
  const last = stepIndex === story.steps.length - 1
  const next = stories[(stories.indexOf(story) + 1) % stories.length]!
  return (
    <div
      className="flex shrink-0 items-center gap-2 px-4 pt-2 md:px-6 md:pt-3"
      style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <button
        onClick={() => goTo(stepIndex - 1)}
        disabled={stepIndex === 0}
        aria-label="Previous step"
        className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-porphyry-soft text-ivory transition-colors hover:bg-ivory/20 disabled:pointer-events-none disabled:opacity-40"
      >
        <ArrowLeft className="size-5" />
      </button>
      <button
        onClick={() => (last ? enter(next) : goTo(stepIndex + 1))}
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-gold px-4 text-[15px] font-medium text-porphyry-deep transition-colors hover:bg-ivory"
      >
        <span className="truncate">
          {last ? `Next story: ${next.title}` : `Next: ${story.steps[stepIndex + 1]!.title}`}
        </span>
        <ArrowRight className="size-[1.125rem] shrink-0" />
      </button>
    </div>
  )
}
