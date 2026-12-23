import { stories } from '@/data'
import { AboutDialog } from '@/features/board/AboutDialog'
import { SearchBar } from '@/features/search/SearchBar'
import { StoryTile } from '@/features/stories/StoryTile'
import { useStories } from '@/features/stories/storyMode'
import { useUIStore } from '@/stores/useUIStore'

/** One war, one town, one murder: three ways in. */
const FIRST = ['the-conquest', 'pompeii', 'fall-of-the-republic']
const three = FIRST.map((id) => stories.find((s) => s.id === id)!)

const LINK =
  'text-sm text-ivory-dim underline-offset-4 transition-colors hover:text-gold hover:underline'

/** The first thing people see: what this is, and three ways into it. */
export function StartPage() {
  const isMobile = useUIStore((s) => s.isMobile)
  const setPage = useUIStore((s) => s.setPage)
  const { enter } = useStories()

  const intro = (
    <p className="text-base leading-relaxed text-ivory-soft">
      Twenty-two centuries of Rome on one map, from the first huts in 753 BC to the fall of
      Constantinople in 1453.{' '}
      {isMobile
        ? 'Move the year, look up a place, or start with a story.'
        : 'Move the year below, look up a place, or start with a story.'}
    </p>
  )
  const links = (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <AboutDialog trigger={<button className={LINK}>About and sources</button>} />
      <a
        href="https://buymeacoffee.com/domdemetz"
        target="_blank"
        rel="noopener noreferrer"
        className={LINK}
      >
        Support this atlas
      </a>
    </div>
  )

  if (isMobile)
    return (
      <div className="space-y-5 px-4 pt-1 pb-8">
        <div className="space-y-2">
          <h1 className="font-stone text-[1.75rem] leading-tight text-ivory">
            Atlas of Ancient Rome
          </h1>
          {intro}
        </div>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 scrollbar-none">
          {three.map((s) => (
            <StoryTile key={s.id} story={s} onStart={enter} className="h-36 w-56 snap-center" />
          ))}
        </div>
        <button
          onClick={() => setPage('stories')}
          className="h-12 w-full rounded-xl bg-porphyry-soft text-[15px] text-ivory"
        >
          All {stories.length} stories
        </button>
        {links}
      </div>
    )

  return (
    <div className="pointer-events-none absolute inset-y-0 left-0 z-[1005] w-[42rem] max-w-full bg-[linear-gradient(to_right,var(--color-porphyry)_0,color-mix(in_srgb,var(--color-porphyry)_94%,transparent)_48%,transparent)]">
      <div className="pointer-events-auto flex h-full w-[27rem] flex-col overflow-y-auto px-8 pt-9 pb-6 scrollbar-none low:pt-6 low:pb-4">
        <h1 className="font-stone text-[2.9rem] leading-[1.04] text-ivory low:text-[2.1rem]">
          Atlas of <br className="low:hidden" />
          Ancient Rome
        </h1>
        <div className="mt-4 low:mt-2.5">{intro}</div>
        <SearchBar className="mt-6 shrink-0 low:mt-4" />

        <div className="mt-6 grid shrink-0 grid-cols-2 gap-2.5 low:mt-4">
          <StoryTile story={three[0]!} onStart={enter} full className="col-span-2 h-44 low:h-32" />
          <StoryTile story={three[1]!} onStart={enter} className="h-28 low:h-20" />
          <StoryTile story={three[2]!} onStart={enter} className="h-28 low:h-20" />
        </div>
        <div className="mt-3 flex shrink-0 gap-2.5">
          <button
            onClick={() => setPage('stories')}
            className="h-11 flex-1 rounded-xl bg-porphyry-soft text-[15px] text-ivory transition-colors hover:bg-ivory/20"
          >
            All {stories.length} stories
          </button>
          <button
            onClick={() => setPage(null)}
            className="h-11 flex-1 rounded-xl bg-gold text-[15px] font-medium text-porphyry-deep transition-colors hover:bg-ivory"
          >
            Explore the map
          </button>
        </div>
        <div className="mt-auto pt-6 low:pt-3">{links}</div>
      </div>
    </div>
  )
}
