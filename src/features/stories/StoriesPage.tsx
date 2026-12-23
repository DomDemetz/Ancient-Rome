import { X } from 'lucide-react'
import { stories } from '@/data'
import { useUIStore } from '@/stores/useUIStore'
import { StoryTile } from './StoryTile'
import { useStories } from './storyMode'

/** All the stories, each under its picture. */
export function StoriesPage() {
  const { enter } = useStories()
  const setPage = useUIStore((s) => s.setPage)
  return (
    <div className="space-y-3 px-4 pb-6">
      <div className="flex items-center justify-between pl-2">
        <h2 className="font-stone text-[1.75rem] text-ivory">Stories</h2>
        <button
          onClick={() => setPage(null)}
          aria-label="Close stories"
          className="flex size-11 items-center justify-center rounded-full text-ivory-dim transition-colors hover:bg-porphyry-soft hover:text-ivory"
        >
          <X className="size-5" />
        </button>
      </div>
      {stories.map((story) => (
        <StoryTile key={story.id} story={story} onStart={enter} full className="h-48 w-full" />
      ))}
    </div>
  )
}
