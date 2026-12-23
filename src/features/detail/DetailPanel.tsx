import { entities } from '@/data'
import pictures from '@/data/entities/pictures.json'
import { entityLabels } from '@/lib/colors'
import { formatYear } from '@/lib/geo'
import { useSelectionStore } from '@/stores/useSelectionStore'
import type { Entity } from '@/types'
import { DetailLink, DetailShell } from './DetailShell'

const BUILT: Record<string, string> = {
  road: 'Road, begun in',
  aqueduct: 'Aqueduct, finished in',
  fortification: 'Fortification, begun in',
}

/** What it is, and when: "Event, 264 BC to 241 BC". */
function kindAndYears(entity: Entity): string {
  if (entity.entityType === 'infrastructure' && entity.builtYear != null)
    return `${BUILT[entity.infraType ?? ''] ?? 'Built in'} ${formatYear(entity.builtYear)}`
  if (entity.entityType === 'organization' && entity.founded != null && entity.dissolved == null)
    return `${entityLabels.organization}, founded in ${formatYear(entity.founded)}`
  const years =
    entity.entityType === 'person'
      ? [entity.born, entity.died]
      : entity.entityType === 'organization'
        ? [entity.founded, entity.dissolved]
        : entity.entityType === 'event'
          ? [entity.date, entity.endDate]
          : []
  const span = [...new Set(years.filter((y) => y != null).map(formatYear))].join(' to ')
  return [entityLabels[entity.entityType], span].filter(Boolean).join(', ')
}

/** What only the curated graph knows: a war, the Senate, the Appian Way. Whoever
 *  has a full record is shown there instead (data/entities/records.ts). */
export function DetailPanel() {
  const selectedId = useSelectionStore((s) => s.selectedId)
  const select = useSelectionStore((s) => s.select)
  const entity = entities.find((e) => e.id === selectedId)
  if (!selectedId) return null

  const close = () => select(null)
  if (!entity)
    return (
      <DetailShell
        title="No record"
        body={<p>The atlas has no record of this.</p>}
        onClose={close}
      />
    )

  const picture = (
    pictures as Record<string, { url: string; caption: string; portrait?: boolean }>
  )[entity.id]
  return (
    <DetailShell
      onClose={close}
      hero={picture ? { ...picture, alt: picture.caption } : null}
      title={entity.name}
      subtitle={kindAndYears(entity)}
      body={entity.description && <p>{entity.description}</p>}
      connectionsEntityId={entity.id}
      links={entity.sources.map((source) => (
        <DetailLink
          key={source}
          href={source}
          label={source.includes('wikipedia.org') ? 'Wikipedia' : new URL(source).hostname}
        />
      ))}
    />
  )
}
