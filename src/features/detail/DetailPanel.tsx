import { X } from 'lucide-react'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { entities, connections } from '@/data'
import { EntityHeader } from './EntityHeader'
import { EgoRadar } from './EgoRadar'
import { ConnectionList } from './ConnectionList'
import { SourceLinks } from './SourceLinks'

/** A person, event or legion from the curated graph, with all it is tied to. */
export function DetailPanel() {
  const selectedId = useSelectionStore((s) => s.selectedId)
  const select = useSelectionStore((s) => s.select)
  const entity = entities.find((e) => e.id === selectedId)
  if (!selectedId) return null

  return (
    <article className="relative space-y-7 px-5 pt-5 pb-10 md:px-7">
      <button
        onClick={() => select(null)}
        aria-label="Close detail panel"
        className="absolute top-3 right-3 z-10 flex size-10 items-center justify-center rounded-full text-ivory transition-colors hover:bg-porphyry-soft"
      >
        <X className="size-5" />
      </button>
      {entity ? (
        <>
          <EntityHeader entity={entity} />
          <EgoRadar entityId={entity.id} connections={connections} />
          <ConnectionList entityId={entity.id} connections={connections} />
          {entity.sources.length > 0 && <SourceLinks sources={entity.sources} />}
        </>
      ) : (
        <p className="pr-12 text-base text-ivory-soft">The atlas has no record of this.</p>
      )}
    </article>
  )
}
