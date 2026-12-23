import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from './TopBar'
import { DetailPanel } from '@/features/detail/DetailPanel'
import { WikiDetailPanel } from '@/features/detail/WikiDetailPanel'
import { useURLSync } from '@/app/useURLSync'
import { useMobileDetect } from '@/app/useMobileDetect'
import { MapView } from '@/features/map/MapView'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { useStoryMode } from '@/features/stories/useStoryMode'
import { StoryPanel } from '@/features/stories/StoryPanel'
import { stories } from '@/data'
import { useUIStore } from '@/stores/useUIStore'

export function InvestigationBoard() {
  useURLSync()
  useMobileDetect()

  const storyMode = useStoryMode()
  const isMobile = useUIStore((s) => s.isMobile)
  const [searchParams] = useSearchParams()

  // Auto-start story from URL param (e.g., /?story=fall-of-republic)
  useEffect(() => {
    const storyId = searchParams.get('story')
    if (storyId && !storyMode.activeStory) {
      const story = stories.find((s) => s.id === storyId)
      if (story) storyMode.enter(story)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col h-dvh">
      <TopBar storyMode={storyMode} />

      {/* a story stands beside the map, on a phone below it */}
      <div className={`flex flex-1 overflow-hidden ${isMobile ? 'flex-col-reverse' : ''}`}>
        {storyMode.activeStory && (
          <StoryPanel
            story={storyMode.activeStory}
            stepIndex={storyMode.stepIndex}
            onStep={storyMode.goTo}
            onStart={storyMode.enter}
            onExit={storyMode.exit}
          />
        )}
        <div className="flex-1 overflow-hidden relative">
          <ErrorBoundary>
            <MapView />
          </ErrorBoundary>
        </div>

        {/* Detail panels — shown when an entity is selected; self-hide when
            nothing is selected. */}
        <DetailPanel />
        <WikiDetailPanel />
      </div>
    </div>
  )
}
