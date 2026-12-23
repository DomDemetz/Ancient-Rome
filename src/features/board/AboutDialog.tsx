import type { ReactElement } from 'react'
import { stories } from '@/data'
import { STORY_PICTURES } from '@/data/stories/pictures'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/ui/dialog'

const SOURCES: Array<{ name: string; what: string; license: string; url: string }> = [
  { name: 'Pleiades', what: 'ancient places', license: 'CC BY', url: 'https://pleiades.stoa.org' },
  {
    name: 'DARE / AWMC',
    what: 'settlements, roads, provinces',
    license: 'CC BY / ODbL',
    url: 'https://imperium.ahlfeldt.se',
  },
  {
    name: 'Itiner-e',
    what: 'the course of the roads, close by',
    license: 'CC BY-NC',
    url: 'https://itiner-e.org',
  },
  {
    name: 'OpenStreetMap',
    what: 'outlines of the ruins and streets of Rome, the Tiber',
    license: 'ODbL',
    url: 'https://www.openstreetmap.org/copyright',
  },
  { name: 'Vici.org', what: 'archaeological sites', license: 'CC BY-SA', url: 'https://vici.org' },
  {
    name: 'Cliopatria (Seshat)',
    what: 'every other state on earth, corrected here where its borders or dates were wrong',
    license: 'CC BY 4.0',
    url: 'https://github.com/Seshat-Global-History-Databank/cliopatria',
  },
  {
    name: 'Chandler & Reba et al.',
    what: 'city populations over 6,000 years',
    license: 'CC BY',
    url: 'https://www.nature.com/articles/sdata201634',
  },
  {
    name: 'ORBIS (Stanford)',
    what: 'travel & trade network',
    license: 'MIT',
    url: 'https://orbis.stanford.edu',
  },
  {
    name: 'Wikidata / Wikipedia',
    what: 'identity & knowledge',
    license: 'CC0 / CC BY-SA',
    url: 'https://www.wikidata.org',
  },
  {
    name: 'Natural Earth',
    what: 'coastlines',
    license: 'Public domain',
    url: 'https://www.naturalearthdata.com',
  },
]

const LINK = 'text-gold underline-offset-4 hover:underline'

/** What the atlas is made of: the data, and the pictures on the stories. */
export function AboutDialog({ trigger }: { trigger: ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[85vh] overflow-y-auto p-7">
        <DialogHeader>
          <DialogTitle className="font-stone text-2xl text-ivory">
            Atlas of Ancient Rome
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6 text-[15px] leading-relaxed text-ivory-soft">
          <p>
            An open atlas of the Roman world: its cities, roads, battles and neighbors from 753 BC
            to 1453, on one timeline. Every place links back to the source it comes from.
          </p>
          <section>
            <h3 className="mb-2 font-stone text-lg text-ivory">Open data</h3>
            <ul className="space-y-2">
              {SOURCES.map((s) => (
                <li key={s.name} className="text-sm leading-snug">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {s.name}
                  </a>
                  , {s.what} <span className="text-ivory-dim">({s.license})</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="mb-2 font-stone text-lg text-ivory">Paintings</h3>
            <ul className="space-y-1.5 text-sm leading-snug">
              {stories.map((story) => {
                const p = STORY_PICTURES[story.id]
                return (
                  p?.title && (
                    <li key={story.id}>
                      {p.title} <span className="text-ivory-dim">({p.by})</span>
                    </li>
                  )
                )
              })}
            </ul>
            <p className="mt-2 text-sm text-ivory-dim">
              All free of rights, from Wikimedia Commons.
            </p>
          </section>
          <p className="text-sm">
            The{' '}
            <a
              href="https://github.com/DomDemetz/Ancient-Rome"
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              code and the data
            </a>{' '}
            are open too. Corrections are welcome.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
