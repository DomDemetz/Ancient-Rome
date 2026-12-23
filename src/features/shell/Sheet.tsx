import { useEffect, useRef, type ReactNode } from 'react'
import { useUIStore, type Detent } from '@/stores/useUIStore'
import { SHEET_HALF, SHEET_PEEK } from './room'

const TOP_GAP = 60

const heightOf = (d: Detent) =>
  d === 'peek'
    ? SHEET_PEEK
    : d === 'half'
      ? Math.round(window.innerHeight * SHEET_HALF)
      : window.innerHeight - TOP_GAP

/** At its lowest the sheet stands on the phone's own bar, not behind it. */
const cssHeight = (d: Detent) =>
  d === 'peek' ? `calc(${SHEET_PEEK}px + env(safe-area-inset-bottom, 0px))` : `${heightOf(d)}px`

interface SheetProps {
  head: ReactNode
  children: ReactNode
  /** stays in sight while the content scrolls */
  foot?: ReactNode
  /** what the content is: another one begins at its top */
  contentKey: string
}

/**
 * The phone's one sheet: the timeline rides on its upper edge, the open page
 * lies below it. Pulled by the edge, it settles at a peek, half or full; the
 * content scrolls by itself.
 */
export function Sheet({ head, children, foot, contentKey }: SheetProps) {
  const sheet = useUIStore((s) => s.sheet)
  const setSheet = useUIStore((s) => s.setSheet)
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; height: number; at: number; moved: boolean } | null>(null)
  const hasContent = !!children

  useEffect(() => {
    const fit = () => {
      if (box.current) box.current.style.height = cssHeight(hasContent ? sheet : 'peek')
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [sheet, hasContent])

  const settle = (height: number, speed: number) => {
    // a flick counts for more than the place where it ended
    const to = height + speed * 180
    const near = (['peek', 'half', 'full'] as const).reduce((a, b) =>
      Math.abs(heightOf(b) - to) < Math.abs(heightOf(a) - to) ? b : a,
    )
    if (box.current) {
      box.current.style.transition = ''
      box.current.style.height = cssHeight(near)
    }
    setSheet(near)
  }

  return (
    <section
      ref={box}
      aria-label="Timeline and details"
      className="sheet absolute inset-x-0 bottom-0 z-[1050] flex flex-col overflow-hidden rounded-t-2xl bg-porphyry shadow-lift"
    >
      <div
        className="shrink-0 touch-none"
        onPointerDown={(e) => {
          if (!hasContent || (e.target as HTMLElement).closest('input, button:not([data-handle])'))
            return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = {
            y: e.clientY,
            height: box.current!.offsetHeight,
            at: performance.now(),
            moved: false,
          }
          box.current!.style.transition = 'none'
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          if (Math.abs(e.clientY - d.y) > 4) d.moved = true
          const height = Math.min(
            heightOf('full'),
            Math.max(SHEET_PEEK, d.height + d.y - e.clientY),
          )
          box.current!.style.height = `${height}px`
        }}
        onPointerUp={(e) => {
          const d = drag.current
          drag.current = null
          if (!d) return
          if (!d.moved) {
            box.current!.style.transition = ''
            return setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'half')
          }
          const by = d.y - e.clientY
          settle(d.height + by, by / Math.max(1, performance.now() - d.at))
        }}
        onPointerCancel={() => {
          drag.current = null
          settle(box.current!.offsetHeight, 0)
        }}
      >
        {hasContent ? (
          <button
            data-handle
            aria-label={sheet === 'peek' ? 'Pull the sheet up' : 'Change the height of the sheet'}
            // the pointer is handled above, this is for the keyboard
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setSheet(sheet === 'half' ? 'peek' : 'half')
            }}
            className="mx-auto block px-8 pt-2.5 pb-1.5"
          >
            <span className="block h-1 w-10 rounded-full bg-ivory/30" />
          </button>
        ) : (
          <div className="h-3" />
        )}
        {head}
      </div>
      <div key={contentKey} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
      {foot}
    </section>
  )
}
