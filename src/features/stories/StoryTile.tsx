import { cn } from '@/lib/utils'
import type { Story } from '@/types'

interface StoryTileProps {
  story: Story
  onStart: (story: Story) => void
  /** the story in a sentence, under its title */
  full?: boolean
  className?: string
}

/** A story as its picture: click it and it begins. */
export function StoryTile({ story, onStart, full, className }: StoryTileProps) {
  return (
    <button
      onClick={() => onStart(story)}
      className={cn(
        'group relative block shrink-0 overflow-hidden rounded-xl bg-porphyry-soft text-left',
        className,
      )}
    >
      <img
        src={`/stories/${story.id}.webp`}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
      />
      <span className="absolute inset-0 bg-linear-to-t from-porphyry-deep from-5% via-porphyry-deep/70 via-40% to-transparent to-85%" />
      <span className="absolute inset-x-0 bottom-0 block p-3.5">
        <span
          className={cn(
            'block font-stone text-ivory',
            full ? 'text-[22px]' : 'text-lg',
            'leading-tight',
          )}
        >
          {story.title}
        </span>
        {full && (
          <span className="mt-1 block text-sm leading-snug text-ivory-soft">
            {story.description}
          </span>
        )}
      </span>
    </button>
  )
}
