import { useSliced } from '@/hooks/useSliced'
import { DetailLink } from './DetailShell'
import { isByHand, linkFor } from './recordLink'

/**
 * Linked provenance for the detail panel: one link for each source RECORD the
 * site was joined from: the vici.org page, the Pleiades place, the DARE place,
 * the Wikidata item. The atlas's receipts: every dot can show where it came from.
 */
export function RecordSourceLinks({ id, skipUrls = [] }: { id: string; skipUrls?: string[] }) {
  const site = useSliced('sites', id)
  if (!site) return null
  const keys = site.src ?? [id]
  const links = new Map(
    keys.flatMap((key) => {
      const link = linkFor(key)
      return link && !skipUrls.includes(link.url) ? [[link.url, link.label]] : []
    }),
  )
  return (
    <>
      {[...links].map(([url, label]) => (
        <DetailLink key={url} href={url} label={label} />
      ))}
      {keys.every(isByHand) && (
        <span className="basis-full text-sm text-ivory-dim">
          {links.size === 0 && 'Our own list. '}The place is approximate.
        </span>
      )}
    </>
  )
}
