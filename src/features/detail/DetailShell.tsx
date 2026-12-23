import { useState, type ReactNode } from 'react'
import { X, ChevronDown, ExternalLink } from 'lucide-react'
import { connections } from '@/data'
import { filePage, wide } from '@/lib/picture'
import { cn } from '@/lib/utils'
import { ConnectionList } from './ConnectionList'

/**
 * THE detail page — one display contract for every record (Dominik 2026-07-11:
 * display must not vary by which data path an entity fell through; same rule
 * as buildPopup in src/lib/wiki-popup.ts). Its slots come always in this order,
 * and empty ones vanish without changing the structure:
 *   1 picture and the close button
 *   2 name, and what and where it is
 *   3 text (extract/description paragraphs, warnings, extra images)
 *   4 more to see (a place's people over time, what is near, stories)
 *   5 facts (FactRow list)
 *   6 connections (ConnectionList)
 *   7 sources, with the external links
 * Variants are thin content-mappers that feed these slots — they never
 * render their own chrome.
 */

export interface DetailFact {
  label: string
  value: string
  source?: string
}

/** A part of the page under its own heading. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 font-stone text-xl text-ivory">{title}</h3>
      {children}
    </section>
  )
}

export function FactRow({ label, value, source }: DetailFact) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-2 text-[15px] first:border-0">
      <dt className="shrink-0 text-ivory-dim">{label}</dt>
      <dd className="text-right text-ivory" title={source && `Source: ${source}`}>
        {value}
      </dd>
    </div>
  )
}

/** One uniform external-link style (matches RecordSourceLinks). */
export function DetailLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full bg-ivory/10 px-3 py-1.5 text-sm text-ivory transition-colors hover:bg-ivory/20"
    >
      {label} <ExternalLink className="size-3 text-ivory-dim" />
    </a>
  )
}

export interface Hero {
  url: string
  alt: string
  /** what it shows, where that is not simply the thing the page is about */
  caption?: string
  license?: string
  /** a face: it stands beside the name instead of across the page */
  portrait?: boolean
}

function Picture({ url, alt, caption, license, portrait }: Hero) {
  // the wide file, or what the record has where there is no bigger one
  const [src, setSrc] = useState(wide(url))
  const [gone, setGone] = useState(false)
  const [tall, setTall] = useState(false)
  if (gone) return null
  const credit = [caption, license].filter(Boolean).join(', ')
  const source = filePage(url)
  if (portrait)
    return (
      <img
        src={src}
        alt={alt}
        className="h-40 w-30 shrink-0 rounded-lg bg-porphyry-soft object-cover object-top"
        onError={() => (src === url ? setGone(true) : setSrc(url))}
      />
    )
  return (
    <figure className="relative h-48 overflow-hidden bg-porphyry-soft md:h-60">
      <img
        src={src}
        alt={alt}
        // a statue keeps its head
        className={cn('size-full object-cover', tall && 'object-[50%_12%]')}
        onLoad={(e) => setTall(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
        onError={() => (src === url ? setGone(true) : setSrc(url))}
      />
      {(credit || source) && (
        <figcaption className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-md bg-porphyry-deep/80 px-2 py-0.5 text-xs text-ivory-soft">
          {source ? (
            <a
              href={source}
              target="_blank"
              rel="noopener noreferrer"
              title="The picture on Wikimedia Commons, with its author and license"
              className="hover:text-ivory hover:underline"
            >
              {credit || 'Wikimedia Commons'}
            </a>
          ) : (
            credit
          )}
        </figcaption>
      )}
    </figure>
  )
}

export interface DetailShellProps {
  /** how well the record is attested, beside the sources */
  badge?: ReactNode
  onClose: () => void
  hero?: Hero | null
  title: string
  /** what and where it is */
  subtitle?: string | null
  /** dimmer second line (Greek name) */
  subtitle2?: string | null
  body?: ReactNode
  more?: ReactNode
  facts?: DetailFact[]
  /** source-name chips + optional extra evidence content */
  sources?: { chips?: string[]; extra?: ReactNode } | null
  /** external links (DetailLink / RecordSourceLinks nodes) */
  links?: ReactNode
  /** entity id for ConnectionList */
  connectionsEntityId?: string | null
}

export function DetailShell({
  badge,
  onClose,
  hero,
  title,
  subtitle,
  subtitle2,
  body,
  more,
  facts,
  sources,
  links,
  connectionsEntityId,
}: DetailShellProps) {
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const chips = sources?.chips ?? []

  return (
    <article className="relative pb-10">
      <button
        onClick={onClose}
        aria-label="Close panel"
        className="absolute top-3 right-3 z-10 flex size-10 items-center justify-center rounded-full bg-porphyry/85 text-ivory transition-colors hover:bg-porphyry-soft"
      >
        <X className="size-5" />
      </button>
      {hero && !hero.portrait && <Picture key={hero.url} {...hero} />}

      <div className="space-y-7 px-5 pt-5 md:px-7">
        <div className="space-y-4">
          <div className="flex items-end gap-4">
            {hero?.portrait && <Picture key={hero.url} {...hero} />}
            <header className={hero && !hero.portrait ? undefined : 'pr-12'}>
              <h2 className="font-stone text-[2rem] leading-[1.1] text-balance text-ivory">
                {title}
              </h2>
              {subtitle && <p className="mt-1.5 text-[15px] text-ivory-dim">{subtitle}</p>}
              {subtitle2 && <p className="text-[15px] text-ivory-dim">{subtitle2}</p>}
            </header>
          </div>
          {body && <div className="space-y-3 text-base leading-[1.65] text-ivory-soft">{body}</div>}
        </div>

        {more}

        {facts && facts.length > 0 && (
          <Section title="Facts">
            <dl>
              {facts.map((f) => (
                <FactRow key={f.label + f.value} {...f} />
              ))}
            </dl>
          </Section>
        )}

        {connectionsEntityId && (
          <ConnectionList entityId={connectionsEntityId} connections={connections} />
        )}

        {(links || chips.length > 0 || sources?.extra) && (
          <Section title="Sources">
            {chips.length > 0 && (
              <p className="mb-3 text-[15px] text-ivory-soft">
                {chips.join(', ')} {badge}
              </p>
            )}
            {links && <div className="flex flex-wrap gap-2">{links}</div>}
            {sources?.extra && (
              <div className="mt-3">
                <button
                  onClick={() => setSourcesOpen(!sourcesOpen)}
                  aria-expanded={sourcesOpen}
                  className="flex items-center gap-1.5 py-1 text-sm text-ivory-dim transition-colors hover:text-ivory"
                >
                  How this record was put together
                  <ChevronDown
                    className={`size-4 transition-transform ${sourcesOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {sourcesOpen && <div className="mt-2 space-y-4 text-sm">{sources.extra}</div>}
              </div>
            )}
          </Section>
        )}
      </div>
    </article>
  )
}
