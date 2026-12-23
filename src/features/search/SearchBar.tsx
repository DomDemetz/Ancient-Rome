import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { goTo, searchReady, useSearch, type SearchItem } from './searchItems'

const SUGGESTIONS = ['Rome', 'Justinian I', 'Battle of Actium', 'Sasanian Empire', 'Alexandria']

interface SearchBarProps {
  /** rises out of the page it stands on, instead of lying in it */
  floating?: boolean
  className?: string
}

export function SearchBar({ floating, className }: SearchBarProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const results = useSearch(query, open)

  // Reset keyboard highlight when the result set changes — done during
  // render (React's "adjust state when props change" pattern), not in an
  // effect, to avoid a cascading re-render.
  const [prevResults, setPrevResults] = useState(results)
  if (prevResults !== results) {
    setPrevResults(results)
    setActiveIdx(-1)
  }

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
      if (e.key === 'Escape') {
        setOpen(false)
        input.current?.blur()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const pick = (item: SearchItem) => {
    setQuery('')
    setOpen(false)
    input.current?.blur()
    goTo(item)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => (i > 0 ? i - 1 : results.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(results[Math.max(0, activeIdx)]!)
    }
  }

  const asked = query.trim().length > 1
  const nothing = asked && results.length === 0

  return (
    <div ref={box} className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-ivory-dim" />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="search-results"
        aria-autocomplete="list"
        aria-label="Search the atlas"
        placeholder="City, emperor, battle"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={cn(
          'h-12 w-full rounded-xl pr-10 pl-11 text-base text-ivory outline-none placeholder:text-ivory-dim focus:ring-2 focus:ring-gold',
          floating ? 'bg-porphyry shadow-lift' : 'bg-porphyry-soft',
        )}
      />
      {query && (
        <button
          onClick={() => {
            setQuery('')
            input.current?.focus()
          }}
          aria-label="Clear the search"
          className="absolute top-0 right-0 flex size-12 items-center justify-center text-ivory-dim hover:text-ivory"
        >
          <X className="size-4" />
        </button>
      )}

      {open && (results.length > 0 || nothing || !query.trim()) && (
        <div className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-xl bg-porphyry-soft shadow-lift">
          {results.length > 0 ? (
            <ul
              id="search-results"
              role="listbox"
              className="max-h-[min(28rem,60dvh)] overflow-y-auto py-1.5"
            >
              {results.map((item, i) => (
                <li key={item.id} role="option" aria-selected={i === activeIdx}>
                  <button
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-2 text-left',
                      i === activeIdx && 'bg-ivory/10',
                    )}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => pick(item)}
                    onPointerEnter={() => setActiveIdx(i)}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] text-ivory">{item.name}</span>
                      <span className="block truncate text-[13px] text-ivory-dim">
                        {item.category}
                        {item.sub && `, ${item.sub}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-3.5">
              <p className="text-sm text-ivory-soft">
                {nothing && !searchReady()
                  ? 'One moment, the full list is loading. Until then:'
                  : nothing
                    ? `Nothing found for “${query.trim()}”. Try another spelling, or one of these:`
                    : 'For example'}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SUGGESTIONS.map((name) => (
                  <button
                    key={name}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setQuery(name)}
                    className="rounded-full bg-ivory/10 px-3 py-1.5 text-sm text-ivory transition-colors hover:bg-ivory/20"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
