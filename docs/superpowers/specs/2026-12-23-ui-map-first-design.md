# The interface: the map first

The map is the page. Everything else is one page on the left, one Layers button
on the right and the timeline below; on a phone the page and the timeline share
one sheet at the bottom.

## Rules

- **One page at a time** on the left (408 px): start, stories, a story, a record.
  Opening one closes the other. Layers opens on the right and may stand beside it.
- **The map knows what covers it** (`src/features/shell/room.ts`). Flights, links
  and the shared address all mean the middle of the part that can be seen
  (`src/features/map/seen.ts`).
- **Every record uses `DetailShell`**: picture, name, one line on what it is, text,
  then sections. A click on a city opens its page directly.
- **The timeline shows measured data.** Its shape is the size of the empire from
  the borders on the map (`scripts/build-empire-size.py`), west and east apart.
- **Estimates are rounded** (`roundPeople`); what the sources do not know is left out.

## Look

Porphyry panels, ivory text, gold as the only accent; the tokens stand at the top
of `src/index.css`. Marcellus for titles and years, Geist for everything that is
read. Sentence case, no labels in capitals. Low screens (`low:`, up to 864 px) get
a tighter start page.

The story pictures are paintings in the public domain, listed with painter and
title in `src/data/stories/pictures.ts` and shown under "About and sources".

## Checks

`node e2e/journeys.mjs http://localhost:5200` against `npx vite preview --port 5200`:
what visitors do, on a desktop and on a phone, in under a minute.
