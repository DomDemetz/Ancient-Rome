import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { entities, stories } from '@/data'
import { formatYear } from '@/lib/geo'
import { cn } from '@/lib/utils'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { useUIStore } from '@/stores/useUIStore'
import type { Story } from '@/types'

interface StoryPanelProps {
  story: Story
  stepIndex: number
  onStep: (index: number) => void
  onStart: (story: Story) => void
  onExit: () => void
}

const nameOf = new Map(entities.map((e) => [e.id, e.name]))

/** A story beside its map: a column on the left, on a phone the lower half. */
export function StoryPanel({ story, stepIndex, onStep, onStart, onExit }: StoryPanelProps) {
  const isMobile = useUIStore((s) => s.isMobile)
  const selectedId = useSelectionStore((s) => s.selectedId)
  const select = useSelectionStore((s) => s.select)
  const step = story.steps[stepIndex]
  const last = stepIndex === story.steps.length - 1
  const next = stories[(stories.indexOf(story) + 1) % stories.length]

  const text = useRef<HTMLDivElement>(null)
  useEffect(() => {
    text.current?.scrollTo(0, 0)
  }, [step])

  // arrow keys turn the pages, unless they are busy on the timeline or the map
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = document.activeElement
      if (at && at !== document.body && !at.closest('[data-story]')) return
      if (e.key === 'ArrowRight' && !last) onStep(stepIndex + 1)
      if (e.key === 'ArrowLeft' && stepIndex > 0) onStep(stepIndex - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stepIndex, last, onStep])

  return (
    <section
      data-story
      aria-label={`Story: ${story.title}`}
      className={cn(
        'flex flex-col shrink-0 bg-[#0c0c10] border-white/[0.08]',
        isMobile ? 'h-[46%] border-t' : 'w-[380px] border-r',
      )}
    >
      <div className={cn('shrink-0', isMobile ? 'px-4 pt-1' : 'px-7 pt-5')}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-serif italic text-sm text-amber-500/80 truncate">{story.title}</p>
          <button
            onClick={onExit}
            aria-label="Exit story"
            className="flex items-center justify-center size-11 -mr-3 shrink-0 text-slate-500 hover:text-white transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex gap-1">
          {story.steps.map((s, i) => (
            <button
              key={s.id}
              onClick={() => onStep(i)}
              aria-label={`Step ${i + 1}: ${s.title}`}
              aria-current={i === stepIndex ? 'step' : undefined}
              title={s.title}
              className="group flex-1 py-2"
            >
              <span
                className={cn(
                  'block h-[3px] rounded-full transition-colors duration-500',
                  i <= stepIndex ? 'bg-amber-500' : 'bg-white/10 group-hover:bg-white/30',
                )}
              />
            </button>
          ))}
        </div>
      </div>

      <div
        ref={text}
        className={cn('flex-1 min-h-0 overflow-y-auto', isMobile ? 'px-4 py-2' : 'px-7 pt-5 pb-6')}
      >
        <div key={step.id} className="animate-fade-up">
          {step.year !== undefined && (
            <p className="text-sm font-semibold text-amber-400/90 tabular-nums">
              {formatYear(step.year)}
            </p>
          )}
          <h2
            className={cn(
              'font-serif font-bold text-amber-50 leading-tight text-balance',
              isMobile ? 'text-xl mb-2' : 'text-[26px] mt-1 mb-4',
            )}
          >
            {step.title}
          </h2>
          {step.content.split('\n\n').map((p) => (
            <p key={p} className="text-[15px] leading-[1.65] text-slate-300 mb-3.5 text-pretty">
              {p}
            </p>
          ))}
          {step.entityIds && step.entityIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1.5">
              {step.entityIds.map((id) => (
                <button
                  key={id}
                  onClick={() => select(selectedId === id ? null : id)}
                  aria-pressed={selectedId === id}
                  className={cn(
                    'rounded-full border px-3 text-xs transition-colors',
                    isMobile ? 'py-2' : 'py-1',
                    selectedId === id
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 text-slate-400 hover:text-amber-200 hover:border-amber-500/40',
                  )}
                >
                  {nameOf.get(id) ?? id}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        className={cn(
          'shrink-0 flex items-center gap-2 border-t border-white/[0.06]',
          isMobile ? 'px-4 py-2' : 'px-7 py-4',
        )}
        style={
          isMobile
            ? { paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }
            : undefined
        }
      >
        <button
          onClick={() => onStep(stepIndex - 1)}
          disabled={stepIndex === 0}
          aria-label="Previous step"
          className="flex items-center justify-center size-11 rounded-full border border-white/10 text-slate-300 hover:text-white hover:border-white/25 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          onClick={() => (last ? onStart(next) : onStep(stepIndex + 1))}
          className="flex flex-1 items-center justify-center gap-2 h-11 px-4 min-w-0 rounded-full bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold active:scale-[0.98] transition-all"
        >
          <span className="truncate">
            {last ? `Next story: ${next.title}` : `Next: ${story.steps[stepIndex + 1].title}`}
          </span>
          <ArrowRight className="size-4 shrink-0" />
        </button>
      </div>
    </section>
  )
}
