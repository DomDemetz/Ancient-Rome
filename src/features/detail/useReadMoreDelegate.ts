import { useEffect } from 'react'
import { useFeatureDetailStore, type FeatureFallback } from '@/stores/useFeatureDetailStore'

/** What the popup said: the panel keeps its name, and shows this much even
 *  where no knowledge entry exists. */
function cardOf(btn: HTMLElement): FeatureFallback {
  const say = (part: string) =>
    btn.closest('.leaflet-popup-content')?.querySelector(`.map-tooltip-${part}`)?.textContent ??
    undefined
  return {
    title: say('title'),
    kind: say('sub'),
    dates: say('detail')
      ?.match(/((from|until) )?\d+ (BC|AD)[^,]*/)?.[0]
      .trim(),
  }
}

/** Global click delegate for "Read more" buttons in map popups.
 *  Uses capture phase so the event fires before Leaflet's stopPropagation
 *  on the popup pane can swallow it during the bubble phase. */
export function useReadMoreDelegate() {
  const openFeature = useFeatureDetailStore((s) => s.openFeature)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const btn = (e.target as HTMLElement).closest('.map-tooltip-readmore') as HTMLElement | null
      if (!btn) return
      const id = btn.dataset.wikiId
      const layer = btn.dataset.wikiLayer
      if (id && layer) openFeature(id, layer, btn.dataset.entityId, cardOf(btn))
    }
    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [openFeature])
}
