import { Check, Layers, Minus, Plus, Share2, X } from 'lucide-react'
import type { Map as LeafletMap } from 'leaflet'
import { LayersPanel } from '@/features/layers/LayersPanel'
import { LAYERS_WIDTH, middleOffset } from '@/features/shell/room'
import { useShareLink } from '@/features/shell/useShareLink'
import { useUIStore } from '@/stores/useUIStore'
import { cn } from '@/lib/utils'

const BUTTON =
  'flex h-11 items-center justify-center gap-2.5 bg-porphyry text-[15px] text-ivory transition-colors hover:bg-porphyry-soft'

/** One step in or out around the middle of what can be seen, not of the window. */
function zoomBy(map: LeafletMap | null, step: number) {
  if (!map) return
  const [x, y] = middleOffset()
  const at = map.getSize().divideBy(2)
  map.setZoomAround(at.add([x, y]), map.getZoom() + step)
}

/** The layers, the link to this view, and the zoom: all on the map's right. */
export function MapControls({ mapRef }: { mapRef: React.RefObject<LeafletMap | null> }) {
  const open = useUIStore((s) => s.layersPanelOpen)
  const setOpen = useUIStore((s) => s.setLayersPanelOpen)
  const { copied, share } = useShareLink()

  return (
    <>
      {open && (
        <aside
          aria-label="Layers"
          className="absolute inset-y-0 right-0 z-[1002] flex flex-col bg-porphyry shadow-lift"
          style={{ width: LAYERS_WIDTH }}
        >
          <div className="flex h-[4.5rem] shrink-0 items-center justify-between pr-3 pl-6">
            <h2 className="font-stone text-2xl text-ivory">Layers</h2>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close layers"
              className="flex size-11 items-center justify-center rounded-full text-ivory-dim transition-colors hover:bg-porphyry-soft hover:text-ivory"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <LayersPanel />
          </div>
        </aside>
      )}

      {!open && (
        <div className="absolute top-3 right-3 z-[1001] flex gap-2">
          <button
            onClick={share}
            className={cn(BUTTON, 'rounded-xl px-4 shadow-lift')}
            aria-label={copied ? 'Link copied' : 'Copy a link to this view'}
          >
            {copied ? (
              <Check className="size-[1.125rem]" />
            ) : (
              <Share2 className="size-[1.125rem]" />
            )}
            {copied ? 'Link copied' : 'Share'}
          </button>
          <button
            onClick={() => setOpen(true)}
            className={cn(BUTTON, 'rounded-xl px-4 shadow-lift')}
          >
            <Layers className="size-[1.125rem]" />
            Layers
          </button>
        </div>
      )}

      <div
        className="absolute bottom-8 z-[1001] flex flex-col overflow-hidden rounded-xl shadow-lift"
        style={{ right: open ? LAYERS_WIDTH + 12 : 12 }}
      >
        <button
          onClick={() => zoomBy(mapRef.current, 1)}
          className={cn(BUTTON, 'w-11')}
          aria-label="Zoom in"
        >
          <Plus className="size-5" />
        </button>
        <button
          onClick={() => zoomBy(mapRef.current, -1)}
          className={cn(BUTTON, 'w-11 border-t border-line')}
          aria-label="Zoom out"
        >
          <Minus className="size-5" />
        </button>
      </div>
    </>
  )
}
