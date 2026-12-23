import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { entityColors } from '@/lib/colors'
import { getConnectionCategory, connectionCategoryColors } from '@/lib/colors'
import { entities } from '@/data'
import { Section } from './DetailShell'
import type { Connection, Entity } from '@/types'

interface ConnectionListProps {
  entityId: string
  connections: Connection[]
}

function formatConnectionType(type: string, other?: Entity): string {
  // events aren't 'located in' a place — they happened there
  if (type === 'located_in' && other?.entityType === 'event') return 'happened in'
  return type.replace(/_/g, ' ')
}

export function ConnectionList({ entityId, connections }: ConnectionListProps) {
  const select = useSelectionStore((s) => s.select)

  // one row for each: Titus is Vespasian's son and his successor
  const rows = useMemo(() => {
    const byOther = new Map<string, Connection[]>()
    for (const c of connections) {
      if (c.source !== entityId && c.target !== entityId) continue
      const other = c.source === entityId ? c.target : c.source
      byOther.set(other, [...(byOther.get(other) ?? []), c])
    }
    return [...byOther]
  }, [connections, entityId])

  if (rows.length === 0) return null

  return (
    <Section title="Connected to">
      <ul className="-mx-2">
        {rows.map(([otherId, conns]) => {
          const other = entities.find((e) => e.id === otherId)
          const kinds = new Set(conns.map((c) => formatConnectionType(c.connectionType, other)))
          return (
            <li key={otherId}>
              <button
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors enabled:hover:bg-ivory/5 disabled:opacity-50"
                onClick={() => other && select(other.id)}
                disabled={!other}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: other
                      ? entityColors[other.entityType]
                      : connectionCategoryColors[getConnectionCategory(conns[0]!.connectionType)],
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ivory">
                    {other?.name ?? otherId}
                  </span>
                  <span className="block text-sm text-ivory-dim first-letter:uppercase">
                    {[...kinds].join(', ')}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ivory-dim" />
              </button>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
