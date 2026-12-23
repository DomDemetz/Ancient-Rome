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

function getConnectedEntity(entityId: string, conn: Connection): Entity | undefined {
  const otherId = conn.source === entityId ? conn.target : conn.source
  return entities.find((e) => e.id === otherId)
}

function formatConnectionType(type: string, other?: Entity): string {
  // events aren't 'located in' a place — they happened there
  if (type === 'located_in' && other?.entityType === 'event') return 'happened in'
  return type.replace(/_/g, ' ')
}

export function ConnectionList({ entityId, connections }: ConnectionListProps) {
  const select = useSelectionStore((s) => s.select)

  const relevant = useMemo(
    () => connections.filter((c) => c.source === entityId || c.target === entityId),
    [connections, entityId],
  )

  if (relevant.length === 0) return null

  return (
    <Section title="Connected to">
      <ul className="-mx-2">
        {relevant.map((conn) => {
          const other = getConnectedEntity(entityId, conn)
          return (
            <li key={conn.id}>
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
                      : connectionCategoryColors[getConnectionCategory(conn.connectionType)],
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ivory">
                    {other?.name ?? (conn.source === entityId ? conn.target : conn.source)}
                  </span>
                  <span className="block text-sm text-ivory-dim first-letter:uppercase">
                    {formatConnectionType(conn.connectionType, other)}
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
