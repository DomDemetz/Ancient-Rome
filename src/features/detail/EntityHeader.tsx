import { Pin, PinOff } from 'lucide-react'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { entityLabels } from '@/lib/colors'
import { formatYear } from '@/lib/geo'
import type { Entity } from '@/types'

function getEntityDates(entity: Entity): { start?: number; end?: number } {
  switch (entity.entityType) {
    case 'person':
      return { start: entity.born, end: entity.died }
    case 'organization':
      return { start: entity.founded, end: entity.dissolved }
    case 'event':
      return { start: entity.date, end: entity.endDate }
    default:
      return {}
  }
}

interface EntityHeaderProps {
  entity: Entity
}

export function EntityHeader({ entity }: EntityHeaderProps) {
  const pinnedIds = useSelectionStore((s) => s.pinnedIds)
  const pin = useSelectionStore((s) => s.pin)
  const unpin = useSelectionStore((s) => s.unpin)

  const isPinned = pinnedIds.includes(entity.id)
  const dates = getEntityDates(entity)
  const label = entityLabels[entity.entityType]

  const years = [dates.start, dates.end].filter((y) => y !== undefined).map(formatYear)

  return (
    <header className="space-y-4">
      <div className="pr-12">
        <h2 className="font-stone text-[2rem] leading-[1.1] text-balance text-ivory">
          {entity.name}
        </h2>
        <p className="mt-1.5 text-[15px] text-ivory-dim">
          {label}
          {years.length > 0 && `, ${years.join(' to ')}`}
        </p>
      </div>
      {entity.description && (
        <p className="text-base leading-[1.65] text-ivory-soft">{entity.description}</p>
      )}
      <button
        onClick={() => (isPinned ? unpin(entity.id) : pin(entity.id))}
        className="inline-flex h-10 items-center gap-2 rounded-full bg-ivory/10 px-4 text-sm text-ivory transition-colors hover:bg-ivory/20"
      >
        {isPinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
        {isPinned ? 'Unpin' : 'Pin'}
      </button>
    </header>
  )
}
