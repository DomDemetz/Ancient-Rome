import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Layers, Share2, Check } from 'lucide-react'
import { DetailPanel } from '@/features/detail/DetailPanel'
import { useReadMoreDelegate } from '@/features/detail/useReadMoreDelegate'
import { WikiDetailPanel } from '@/features/detail/WikiDetailPanel'
import { useURLSync } from '@/app/useURLSync'
import { useMobileDetect } from '@/app/useMobileDetect'
import { MapView } from '@/features/map/MapView'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { LayersPanel } from '@/features/layers/LayersPanel'
import { SearchBar } from '@/features/search/SearchBar'
import { Mark } from '@/features/shell/Mark'
import { PAGE_WIDTH, SHEET_PEEK, pageNow, usePage, usePageKey } from '@/features/shell/room'
import { Sheet } from '@/features/shell/Sheet'
import { StartPage } from '@/features/shell/StartPage'
import { useShareLink } from '@/features/shell/useShareLink'
import { StoriesPage } from '@/features/stories/StoriesPage'
import { StoryModeContext } from '@/features/stories/storyMode'
import { StoryHead, StoryNav, StoryText } from '@/features/stories/StoryPanel'
import { useStoryMode } from '@/features/stories/useStoryMode'
import { TimelinePlayer } from '@/features/timeline/TimelinePlayer'
import { stories } from '@/data'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { useUIStore } from '@/stores/useUIStore'

/** The sign that leads back to the start, and the search. */
function TopRow({ floating }: { floating?: boolean }) {
  const setPage = useUIStore((s) => s.setPage)
  return (
    <div className="flex h-[4.5rem] shrink-0 items-center gap-2 px-3">
      <button
        onClick={() => setPage('start')}
        aria-label="Atlas of Ancient Rome: to the start"
        title="To the start"
        className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-gold transition-colors hover:text-ivory ${
          floating ? 'bg-porphyry shadow-lift' : 'bg-porphyry-soft'
        }`}
      >
        <Mark className="size-6" />
      </button>
      <SearchBar floating={floating} className="min-w-0 flex-1" />
    </div>
  )
}

function Desktop() {
  const page = usePage()
  const pageKey = usePageKey()
  return (
    <div className="flex h-dvh flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <ErrorBoundary>
          <MapView />
        </ErrorBoundary>

        {page === 'start' && <StartPage />}
        {page === null && (
          <div className="absolute top-0 left-0 z-[1005]" style={{ width: PAGE_WIDTH }}>
            <TopRow floating />
          </div>
        )}
        {page !== null && page !== 'start' && (
          <aside
            className="absolute inset-y-0 left-0 z-[1005] flex flex-col bg-porphyry shadow-lift"
            style={{ width: PAGE_WIDTH }}
          >
            {page === 'story' ? (
              <div data-story className="flex min-h-0 flex-1 flex-col">
                <StoryHead />
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <StoryText />
                </div>
                <StoryNav />
              </div>
            ) : (
              <>
                <TopRow />
                <div key={pageKey} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {page === 'stories' && <StoriesPage />}
                  {page === 'record' && <WikiDetailPanel />}
                  {page === 'entity' && <DetailPanel />}
                </div>
              </>
            )}
          </aside>
        )}
      </div>
      <TimelinePlayer />
    </div>
  )
}

function Phone() {
  const page = usePage()
  const pageKey = usePageKey()
  const layersOpen = useUIStore((s) => s.layersPanelOpen)
  const setLayersOpen = useUIStore((s) => s.setLayersPanelOpen)
  const { copied, share } = useShareLink()
  const inStory = page === 'story' && !layersOpen

  return (
    <div className="relative h-dvh overflow-hidden">
      <div
        className="absolute inset-x-0 top-0"
        style={{ bottom: `calc(${SHEET_PEEK - 16}px + env(safe-area-inset-bottom, 0px))` }}
      >
        <ErrorBoundary>
          <MapView />
        </ErrorBoundary>
      </div>

      {!inStory && (
        <div
          // over the sheet, or the list of the search would end behind it
          className="pointer-events-none absolute inset-x-0 top-0 z-[1060] *:first:pointer-events-auto"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <TopRow floating />
          <div className="flex flex-col items-end gap-2 px-3">
            <button
              onClick={() => setLayersOpen(!layersOpen)}
              aria-label="Layers"
              aria-pressed={layersOpen}
              className="pointer-events-auto flex size-12 items-center justify-center rounded-xl bg-porphyry text-ivory shadow-lift aria-pressed:bg-gold aria-pressed:text-porphyry-deep"
            >
              <Layers className="size-5" />
            </button>
            <button
              onClick={share}
              aria-label={copied ? 'Link copied' : 'Copy a link to this view'}
              className="pointer-events-auto flex size-12 items-center justify-center rounded-xl bg-porphyry text-ivory shadow-lift"
            >
              {copied ? <Check className="size-5 text-gold" /> : <Share2 className="size-5" />}
            </button>
          </div>
        </div>
      )}

      <Sheet
        contentKey={layersOpen ? 'layers' : pageKey}
        head={inStory ? <StoryHead /> : <TimelinePlayer compact />}
        foot={inStory && <StoryNav />}
      >
        {layersOpen ? (
          <LayersPanel />
        ) : (
          (page === 'start' && <StartPage />) ||
          (page === 'stories' && <StoriesPage />) ||
          (page === 'story' && (
            <div data-story>
              <StoryText />
            </div>
          )) ||
          (page === 'record' && <WikiDetailPanel />) ||
          (page === 'entity' && <DetailPanel />)
        )}
      </Sheet>
    </div>
  )
}

/** Esc closes the open page, as its cross does. A story is left by its button
 *  only: one key would lose the place in it. */
function useEscape() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // the search and the dialogs have an Esc of their own
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return
      if (document.querySelector('[role="dialog"]')) return
      const page = pageNow()
      if (page === 'record') useFeatureDetailStore.getState().closeFeature()
      else if (page === 'entity') useSelectionStore.getState().select(null)
      else if (page === 'stories') useUIStore.getState().setPage(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export function InvestigationBoard() {
  const storyMode = useStoryMode()
  useURLSync(storyMode)
  useMobileDetect()
  useReadMoreDelegate()
  useEscape()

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

  return <StoryModeContext value={storyMode}>{isMobile ? <Phone /> : <Desktop />}</StoryModeContext>
}
