#!/usr/bin/env node
/**
 * The paths visitors really walk, as assertions: search the famous things,
 * take the first result, expect a real page AND the map to go there; start a
 * story; click a city; do the same on a phone. ("Julius Caesar", first result,
 * "Person not found." once shipped while every screenshot looked right.)
 *
 * Usage: node e2e/journeys.mjs [baseUrl] [part of a journey's name]
 *   baseUrl defaults to http://localhost:5199; run it against a build
 *   (`npx vite preview`), the dev server is slow with the big data files.
 * BROWSER=webkit walks them in the engine of Safari and of every iPhone.
 * Each journey has a fresh browser context, four run at a time. Exits 0 when
 * all of them pass.
 */
import * as browsers from 'playwright'

const BASE = (process.argv[2] ?? 'http://localhost:5199').replace(/\/$/, '')
const ONLY = process.argv[3] ?? ''
const DESKTOP = { viewport: { width: 1440, height: 900 } }
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
}

const near = (c, lat, lng, by) => Math.abs(c.lat - lat) < by && Math.abs(c.lng - lng) < by
const atRome = (c) => near(c, 41.9, 12.5, 0.6)

const journeys = {
  // ── links ──────────────────────────────────────────────────────────
  'a link to a site': async (h) => {
    await h.goto('/?place=port:apa-djar-zurai-surri-suru-tyr-tyre-tyros-arc-4750')
    h.ok('has its name', await h.waitForText(/Tyre\s*Major port/))
    h.ok('who names it', await h.waitForText(/the Amarna letters, Herodotus/))
    h.ok('and where that is from', await h.waitForText(/Ancient Ports/))
    await h.page.waitForTimeout(2500) // the map is on its way there
    // no text, no picture, only the dot on the map: the page still says what it is
    await h.goto('/?place=vici:vici-22379')
    h.ok('also one with nothing but a name', await h.waitForText(/Gournia/))
    h.ok('is not called unnamed', !/Unnamed site|No record|NaN/.test(await h.text()))
  },

  'a link that only names a place': async (h) => {
    await h.goto('/?place=pl-79574')
    h.ok('opens its page', await h.waitForText(/Londinium/))
    await h.page.waitForTimeout(3000)
    const c = await h.view()
    h.ok('and the map goes there', near(c, 51.51, -0.09, 0.2) && c.z === 8, JSON.stringify(c))
    await h.goto('/?place=battle:battle-of-manzikert-1071')
    await h.page.waitForTimeout(4000)
    h.ok('a battle in its year', (await h.year()) === 1071, `year=${await h.year()}`)
    h.ok('and at its field', near(await h.view(), 39.15, 42.54, 0.2), h.page.url())
    // whoever sends a view has chosen it
    await h.goto('/?place=pl-79574&year=300&lat=42&lng=14&z=5')
    await h.page.waitForTimeout(3000)
    h.ok('a view in the link stays', near(await h.view(), 42, 14, 0.2), h.page.url())
  },
  // ── the start ──────────────────────────────────────────────────────
  'start page': async (h) => {
    await h.goto('/')
    h.ok('says what it is', await h.waitForText(/Twenty-two centuries of Rome/))
    h.ok('the bare address stays bare', !h.page.url().includes('?'), h.page.url())
    h.ok('shows the empire', await h.waitForText(/ROMAN EMPIRE/))
    await h.button('Explore the map').click()
    h.ok('gives way to the map', !(await h.text()).includes('Twenty-two centuries'))
    await h.page.getByRole('button', { name: /to the start/ }).click()
    h.ok('comes back', await h.waitForText(/Twenty-two centuries of Rome/))
  },
  'about and sources': async (h) => {
    await h.goto('/')
    await h.button('About and sources').click()
    h.ok('names the data', await h.waitForText(/Pleiades/))
    h.ok('names the paintings', /Vercingetorix throws down his arms/.test(await h.text()))
  },
  'another state': async (h) => {
    await h.goto('/')
    await h.searchAndPick('Parther')
    h.ok('has a page', (await h.heading()) === 'Parthian Empire', await h.heading())
    h.ok('with what it was', await h.waitForText(/Arsacid Empire/))
    h.ok('its size beside that of Rome', await h.waitForText(/million km² in 117 AD, when Rome/))
    h.ok('and the stories about it', await h.waitForText(/In the stories/))
    await h.page.getByRole('button', { name: /Battle of Carrhae/ }).click()
    h.ok('its battles open', await h.waitForText(/Crassus/))
    h.ok('in their year', (await h.year()) === -53, `year=${await h.year()}`)
    await h.goto('/?state=kingdom-of-pontus--87')
    await h.page.waitForTimeout(3500)
    h.ok('a link shows it when it was large', (await h.year()) < -60, `year=${await h.year()}`)
    h.ok('and where', near(await h.view(), 42, 36, 6), h.page.url())
    await h.goto('/?emperor=nobody')
    h.ok('a link to nobody says so', await h.waitForText(/no record of this emperor/))
  },
  'what happened in a year': async (h) => {
    const line = h.page.locator('.chronicle')
    await h.goto('/?year=-210&lat=42&lng=14&z=5')
    h.ok('is said', await h.waitForText(/216 BC\s*Hannibal destroys a Roman army/))
    await line.click()
    h.ok('leads to the battle', await h.waitForText(/key engagement|Combatants/))
    h.ok('and into its year', (await h.year()) === -216, `year=${await h.year()}`)
    h.ok('the page says it now', (await line.count()) === 0)
    await h.goto('/?year=-40&lat=42&lng=14&z=5')
    h.ok('or a story tells it', await h.waitForText(/44 BC\s*Caesar is stabbed/))
    await line.click()
    h.ok('at the right step', await h.waitForText(/The Ides of March/))
    await h.goto('/?year=-300&lat=42&lng=14&z=5')
    await h.waitForText(/312 BC/)
    await h.page.getByRole('button', { name: 'Play' }).click()
    h.ok('the years tell as they run', await h.waitForText(/146 BC\s*Rome destroys Carthage/))
    await h.page.getByRole('button', { name: 'Pause' }).click()
    const stopped = await line.innerText()
    await h.page.waitForTimeout(800)
    h.ok('stopped, the line stays', (await line.innerText()) === stopped, stopped)
  },
  // ── the search ─────────────────────────────────────────────────────
  'names everybody types': async (h) => {
    const first = {
      Pompei: /^Pompeii\nCity/,
      Köln: /^Cologne\nCity/,
      Neapel: /^Naples\nCity/,
      Mailand: /^Milan\nCity/,
      Athen: /^Athens\nCity/,
      Turicum: /^Zurich/,
      Ravenna: /^Ravenna\nCity/,
      Herculaneum: /^Herculaneum\nCity/,
      Brindisi: /^Brundisium\nCity/,
      Timgad: /^Thamugadi\nCity/,
      Vesuvius: /^Vesuvius Mons/,
      Rhein: /^Rhine\nRiver/,
      Ägypten: /^Egypt\nRegion/,
      Sizilien: /^Sicily\nRegion/,
      Hannibal: /^Hannibal\nPerson, soldier/,
      Cannae: /^Battle of Cannae/,
    }
    await h.goto('/')
    const input = h.page.locator('[role=combobox]').first()
    await input.click()
    for (const [typed, wanted] of Object.entries(first)) {
      await input.fill(typed)
      let top = ''
      for (let i = 0; i < 40 && !wanted.test(top); i++) {
        await h.page.waitForTimeout(150)
        top = (await h.page.locator('[role=option]').allInnerTexts())[0] ?? ''
      }
      h.ok(typed, wanted.test(top), top.replace('\n', ', '))
    }
    await input.fill('Sizilien')
    await h.page.waitForTimeout(400)
    await input.press('Enter')
    await h.page.waitForTimeout(3000)
    const { lat, lng } = await h.view()
    h.ok('a land is flown to', Math.hypot(lat - 37.5, lng - 14.2) < 1.5, `${lat}, ${lng}`)
  },
  'the most famous Roman': async (h) => {
    await h.goto('/')
    const rows = await h.searchAndPick('Julius Caesar')
    h.ok(
      'one row for the person',
      rows.filter((r) => /^Julius Caesar\nPerson/.test(r)).length === 1,
      rows.join(' | ').replace(/\n/g, ', '),
    )
    h.ok('his life is told', await h.waitForText(/dictator|Gallic Wars/))
    h.ok('no dead end', !/has no record/.test(await h.text()))
    await h.page.waitForTimeout(2200) // the flight, then the address
    const y = await h.year()
    h.ok('the year is in his lifetime', y >= -100 && y <= -44, `year=${y}`)
    h.ok('the map is at Rome', atRome(await h.view()), JSON.stringify(await h.view()))
  },
  'the most famous building': async (h) => {
    await h.goto('/?year=100&lat=48&lng=2&z=5')
    await h.searchAndPick('Colosseum')
    h.ok('its page opens', await h.waitForText(/largest amphitheatre|Vespasian/))
    h.ok('under its common name', (await h.heading()) === 'Colosseum', await h.heading())
    h.ok('with whom it is connected', await h.waitForText(/Connected to[\s\S]*Vespasian/))
    h.ok('no warning on it', !/town of today/.test(await h.text()))
    await h.page.waitForTimeout(2600)
    const c = await h.view()
    h.ok('the map flew to Rome', atRome(c), JSON.stringify(c))
    h.ok('to the building, not to the city', c.z === 16, `z=${c.z}`)
  },
  'what stands in no city': async (h) => {
    await h.goto('/')
    await h.searchAndPick("Hadrian's Wall")
    h.ok('its page opens', await h.waitForText(/Fortification, begun in 122 AD/))
    h.ok('with a picture', (await h.page.locator('article figure img').count()) === 1)
    await h.page.waitForTimeout(2600)
    const c = await h.view()
    h.ok('the map is in the north of England', near(c, 55, -2.3, 0.6), JSON.stringify(c))
    await h.page.getByRole('button', { name: /^Hadrian\s*built/i }).click()
    h.ok('leads to the emperor', await h.waitForText(/Emperor from 117 AD to 138 AD/))
    h.ok('and he back to it', await h.waitForText(/Connected to[\s\S]*Hadrian's Wall/))
  },
  'a city that ended': async (h) => {
    await h.goto('/?year=117&lat=41.9&lng=12.5&z=5')
    await h.searchAndPick('Pompeii')
    h.ok('its page opens', await h.waitForText(/Vesuvius/))
    await h.page.waitForTimeout(1500)
    h.ok('in its last year', (await h.year()) === 79, `year=${await h.year()}`)
  },
  'the city itself': async (h) => {
    await h.goto('/?year=100&lat=48&lng=2&z=5')
    const rows = await h.searchAndPick('Rome')
    h.ok('the city comes first', /^Rome\nCity/.test(rows[0] ?? ''), rows[0]?.replace(/\n/g, ', '))
    h.ok('its page opens', await h.waitForText(/Capital of the empire/))
    h.ok('with its people', await h.waitForText(/About 9\d\d,000 in 100 AD|About 1,\d\d\d,000/))
    h.ok('with what stands nearby', await h.waitForText(/To see nearby/))
    h.ok('with its stories', await h.waitForText(/In the stories/))
    await h.page.waitForTimeout(2600)
    h.ok('the map flew there', atRome(await h.view()), JSON.stringify(await h.view()))
    h.ok('the address names it', h.page.url().includes('place=pl-423025'), h.page.url())
  },
  // "i tried to search for the circus maximus and it found it but I can't see
  // it on the map": the record opened, the map stayed at city zoom
  'a monument inside a city': async (h) => {
    await h.goto('/')
    const rows = await h.searchAndPick('Circus Maximus')
    h.ok('found', /Circus Maximus/.test(rows[0] ?? ''), rows[0]?.replace(/\n/g, ', '))
    h.ok('its page opens', await h.waitForText(/chariot-racing/))
    await h.page.waitForTimeout(5000)
    const c = await h.view()
    h.ok('close enough to see it', c.z === 16, `z=${c.z}`)
    h.ok('on the spot', Math.hypot(c.lat - 41.886, c.lng - 12.485) < 0.008, JSON.stringify(c))
  },
  'an emperor': async (h) => {
    await h.goto('/')
    await h.searchAndPick('Hadrian')
    h.ok('his page opens', await h.waitForText(/Emperor from 117 AD to 138 AD/))
    await h.page.getByRole('button', { name: /After\s*Antoninus Pius/ }).click()
    h.ok('leads on to the next', await h.waitForText(/Emperor from 138 AD to 161 AD/))
    const y = await h.year()
    h.ok('the year comes along', y >= 138 && y <= 161, `year=${y}`)
  },
  'small things': async (h) => {
    await h.goto('/?year=100&lat=41.9&lng=12.5&z=5')
    h.ok(
      'finds a settlement',
      (await h.search('Hierichous')).some((r) => /Hierichous/.test(r)),
    )
    const gier = await h.search('Aqueduct of the Gier')
    h.ok('finds an aqueduct, once', gier.filter((r) => /Aqueduct of the Gier/.test(r)).length === 1)
    h.ok(
      'finds a battle',
      (await h.search('Battle of Cannae')).some((r) => /Cannae/.test(r)),
    )
    await h.searchAndPick('Aqueduct of the Gier')
    h.ok('the aqueduct says when', await h.waitForText(/Founded\s*100 AD/))
    h.ok('and does not lie in itself', !/In Aqueduct of the Gier/i.test(await h.text()))
  },
  // ── the map ────────────────────────────────────────────────────────
  'a click on a city': async (h) => {
    await h.goto('/?year=117&lat=37.95&lng=27.4&z=9')
    await h.clickCity('Ephesus')
    h.ok('opens its page', await h.waitForText(/temple of Artemis at Ephesus/))
    h.ok('says where it is', await h.waitForText(/Capital of the province of Asia, today Efes/))
    await h.page.getByRole('button', { name: /^Library of Celsus/ }).click()
    h.ok('a sight nearby opens too', await h.waitForText(/Aquila Polemaeanus/))
    await h.button('Close panel').click()
    h.ok('closes again', !/Aquila Polemaeanus/.test(await h.text()))
  },
  'the keyboard': async (h) => {
    await h.goto('/?place=pl-900001&year=117&lat=37.94&lng=27.34&z=9')
    await h.waitForText(/temple of Artemis at Ephesus/)
    await h.page.keyboard.press('Escape')
    await h.page.waitForTimeout(400)
    h.ok('Esc closes a page', !/temple of Artemis/.test(await h.text()))
    await h.page.keyboard.press('ControlOrMeta+k')
    const typing = () => h.page.evaluate(() => document.activeElement?.getAttribute('role'))
    h.ok('Cmd+K leads to the search', (await typing()) === 'combobox', await typing())
  },
  'a link to a city': async (h) => {
    await h.goto('/?place=pl-900001&year=117&lat=37.94&lng=27.34&z=9')
    h.ok('opens on its page', await h.waitForText(/Capital of the province of Asia, today Efes/))
    h.ok('under the name on the map', (await h.heading()) === 'Ephesus', await h.heading())
    const [name, map] = [
      await h.page.locator('.city-label', { hasText: /^Ephesus$/ }).boundingBox(),
      await h.page.locator('.leaflet-container').boundingBox(),
    ]
    const [x, middle] = [name.x + name.width / 2, (408 + map.width) / 2]
    h.ok('in the middle beside it', Math.abs(x - middle) < 12, `${x} for ${middle}`)
  },
  'a battle in the search': async (h) => {
    await h.goto('/')
    await h.searchAndPick('Battle of Cannae')
    h.ok('opens its page', await h.waitForText(/surrounded and\s+practically annihilated/))
    h.ok('says who won', await h.waitForText(/Result\s*Roman defeat/))
    h.ok('and who led', await h.waitForText(/Commander\s*Gaius Terentius Varro/))
    h.ok('in its year', (await h.year()) === -216, `year=${await h.year()}`)
  },
  'a link to a place': async (h) => {
    // too small for the map of the whole empire: the page knows it all the same
    await h.goto('/?place=dare-18559')
    h.ok('says what it is', await h.waitForText(/Uliarios\s*Island/))
  },
  'a battle': async (h) => {
    await h.goto('/?year=-100&lat=44.8386&lng=-0.5783&z=7&layers=battles')
    // the battle of Burdigala stands in the middle of the map, once it is drawn
    const map = await h.page.locator('.leaflet-container').first().boundingBox()
    let title = ''
    for (let i = 0; i < 12 && !title; i++) {
      await h.page.waitForTimeout(1000)
      await h.page.mouse.click(map.x + map.width / 2, map.y + map.height / 2)
      await h.page.waitForTimeout(300)
      title = await h.page.evaluate(
        () => document.querySelector('.map-tooltip-title')?.textContent ?? '',
      )
    }
    h.ok('its card opens', title.length > 0, title || 'none')
    h.ok('without a stutter', !/Battle of (Battle|Siege|Sack|Fall)\b/.test(title), title)
  },
  layers: async (h) => {
    await h.goto('/?year=117&lat=41.9&lng=12.5&z=5')
    await h.button('Layers').click()
    await h.page.getByRole('button', { name: /^The World/ }).click()
    h.ok('a theme changes the map', await h.waitForUrl(/layers=[^&]*empires/), h.page.url())
    await h.page.getByRole('button', { name: /^Military/ }).click()
    const battles = h.page.getByRole('switch', { name: /^Battles/ })
    const was = await battles.getAttribute('aria-checked')
    await battles.click()
    h.ok('a single layer switches', (await battles.getAttribute('aria-checked')) !== was)
  },
  timeline: async (h) => {
    await h.goto('/?year=-200&lat=41.9&lng=12.5&z=5')
    h.ok('opens in the year of the link', await h.waitForText(/200 BC\s*Republic/))
    await h.button('Late Empire').click()
    h.ok('an age is one click away', (await h.year()) >= 284, `year=${await h.year()}`)
    await h.button('Play').click()
    const from = await h.year()
    await h.page.waitForTimeout(1500)
    h.ok('plays', (await h.year()) > from, `${from} to ${await h.year()}`)
  },
  'the back button': async (h) => {
    const back = () => h.page.goBack({ waitUntil: 'commit' })
    await h.goto('/')
    await h.searchAndPick('Ephesus')
    h.ok('a city opens', await h.waitForText(/temple of Artemis at Ephesus/))
    await h.page.waitForTimeout(2500)
    await h.page.getByRole('button', { name: /^Library of Celsus/ }).click()
    h.ok('then a sight in it', await h.waitForText(/Aquila Polemaeanus/))
    await h.page.waitForTimeout(2500)
    await back()
    h.ok('back: the city again', await h.waitForText(/temple of Artemis at Ephesus/))
    await h.page.waitForTimeout(2500)
    h.ok('as it was on the map', (await h.view()).z < 12, JSON.stringify(await h.view()))
    await h.page.goForward({ waitUntil: 'commit' })
    h.ok('forward: the sight', await h.waitForText(/Aquila Polemaeanus/))
    await back()
    await h.waitForText(/temple of Artemis at Ephesus/)
    await back()
    h.ok('back: the start page', await h.waitForText(/Twenty-two centuries of Rome/))
    h.ok('with the bare address', !h.page.url().includes('?'), h.page.url())
  },
  'closing leaves nothing to go back to': async (h) => {
    await h.goto('/')
    await h.button('Explore the map').click()
    await h.page.waitForTimeout(500)
    const length = () => h.page.evaluate(() => window.history.length)
    const before = await length()
    for (const city of ['Carthage', 'Syracuse', 'Capua']) {
      await h.clickCity(city)
      h.ok(`${city} opens`, (await h.waitForText(/To see nearby|Facts/)) && !!(await h.heading()))
      await h.button('Close panel').click()
      await h.page.waitForTimeout(700)
    }
    h.ok('no pile of entries', (await length()) <= before + 1, `${before}, then ${await length()}`)
    await h.page.goBack({ waitUntil: 'commit' })
    h.ok('one step to the start page', await h.waitForText(/Twenty-two centuries of Rome/))
  },
  'back out of a story': async (h) => {
    await h.goto('/?year=117&lat=41.9&lng=12.5&z=5')
    const layers = new URL(h.page.url()).searchParams.get('layers')
    await h.page.getByRole('button', { name: /to the start/ }).click()
    await h.page.getByRole('button', { name: /^The Town Under/ }).click()
    h.ok('begins', await h.waitForText(/A Wall Around Fields/))
    await h.page.getByRole('button', { name: /^Next: / }).click()
    await h.page.waitForTimeout(2500)
    await h.page.goBack({ waitUntil: 'commit' })
    h.ok('back: the start page', await h.waitForText(/Twenty-two centuries of Rome/))
    await h.page.waitForTimeout(2500)
    await h.page.goForward({ waitUntil: 'commit' })
    h.ok('forward: the same step', await h.waitForText(/Rich Before the Romans/))
    await h.button('Exit story').click()
    await h.page.waitForTimeout(2500)
    const now = new URL(h.page.url()).searchParams.get('layers')
    h.ok('the layers are the old ones', now === layers, `${layers}, then ${now}`)
  },
  'a link to a story has no second entry': async (h) => {
    await h.goto('/?story=pompeii')
    h.ok('begins', await h.waitForText(/A Wall Around Fields/))
    await h.page.waitForTimeout(1500)
    const length = await h.page.evaluate(() => window.history.length)
    h.ok('one step back leaves the atlas', length <= 2, String(length))
  },
  // ── the stories ────────────────────────────────────────────────────
  'a story': async (h) => {
    await h.goto('/?year=117&lat=41.9&lng=12.5&z=5')
    await h.page.getByRole('button', { name: /to the start/ }).click()
    await h.page.getByRole('button', { name: /^All \d+ stories/ }).click()
    const tiles = h.page.locator('button img[src^="/stories/"]')
    h.ok('twelve of them', (await tiles.count()) === 12, String(await tiles.count()))
    await h.page.getByRole('button', { name: /^The Conquest/ }).click()
    h.ok('begins', await h.waitForText(/Next: /))
    const first = await h.heading()
    await h.page.getByRole('button', { name: /^Next: / }).click()
    await h.page.waitForTimeout(400)
    h.ok('goes on', (await h.heading()) !== first, `${first}, then ${await h.heading()}`)
    await h.button('Exit story').click()
    h.ok('ends', !/Next: /.test(await h.text()))
  },
  'a story from a city': async (h) => {
    await h.goto('/?place=pl-900001&year=117&lat=37.94&lng=27.34&z=9')
    await h.waitForText(/In the stories/)
    await h.page.getByRole('button', { name: /Gods of Rome/ }).click()
    h.ok('begins where the city comes in', await h.waitForText(/From Jerusalem/))
    await h.button('Exit story').click()
    h.ok('and leads back to the map', !/From Jerusalem/.test(await h.text()))
  },
  // ── the phone ──────────────────────────────────────────────────────
  'phone: start': async (h) => {
    await h.goto('/')
    h.ok('says what it is', await h.waitForText(/Twenty-two centuries of Rome/))
    const wide = await h.page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    h.ok('nothing sticks out sideways', wide <= 0, `${wide} px`)
    // the sheet goes down with the finger
    const before = await h.sheet()
    await h.drag(before.y + 8, 830)
    h.ok('the sheet goes down', (await h.sheet()).height < 160, JSON.stringify(await h.sheet()))
    const input = await h.page.locator('[aria-label="Timeline year"]').boundingBox()
    h.ok('and leaves the whole timeline', input.y + input.height <= 844 + 14)
    await h.drag((await h.sheet()).y + 8, 420)
    h.ok('and comes up again', (await h.sheet()).height > 300, JSON.stringify(await h.sheet()))
  },
  'phone: a city': async (h) => {
    await h.goto('/')
    await h.searchAndPick('Ephesus')
    h.ok('its page opens in the sheet', await h.waitForText(/Capital of the province of Asia/))
    let c = await h.view()
    for (let i = 0; i < 30 && !near(c, 37.94, 27.34, 0.1); i++) {
      await h.page.waitForTimeout(300) // the flight, slower on a busy machine
      c = await h.view()
    }
    h.ok('and the city stands above it', near(c, 37.94, 27.34, 0.1), JSON.stringify(c))
    await h.button('Close panel').click()
    await h.page.waitForTimeout(500)
    h.ok('closed, the sheet goes down', (await h.sheet()).height < 160)
  },
  'phone: a tap on a city': async (h) => {
    await h.goto('/?year=117&lat=37.95&lng=27.4&z=9')
    await h.clickCity('Ephesus')
    h.ok('opens its page', await h.waitForText(/temple of Artemis at Ephesus/))
  },
  'phone: a story': async (h) => {
    await h.goto('/')
    await h.page.getByRole('button', { name: /^The Conquest/ }).click()
    h.ok('begins', await h.waitForText(/Next: /))
    await h.page.getByRole('button', { name: /^Next: / }).click()
    await h.button('Exit story').click()
    h.ok('ends', !/Next: /.test(await h.text()))
  },
  'phone: back': async (h) => {
    await h.goto('/')
    await h.button('Layers').click()
    h.ok('the layers open', await h.waitForText(/Single layers/))
    await h.page.waitForTimeout(500)
    await h.page.goBack({ waitUntil: 'commit' })
    h.ok('back: the start page', await h.waitForText(/Twenty-two centuries of Rome/))
    h.ok('without the layers', !/Single layers/.test(await h.text()))
  },
  'phone: every page begins at its top': async (h) => {
    await h.goto('/')
    await h.page.getByRole('button', { name: /^All \d+ stories/ }).click()
    const title = h.page.getByRole('heading', { name: 'Stories', exact: true })
    h.ok('the stories', await title.isVisible())
    const [t, s] = [await title.boundingBox(), await h.sheet()]
    h.ok('with their title in sight', t.y > s.y + 100, `${t.y} in a sheet from ${s.y}`)
  },
  'phone: layers': async (h) => {
    await h.goto('/?year=117&lat=41.9&lng=12.5&z=5')
    await h.button('Layers').click()
    h.ok('open in the sheet', await h.waitForText(/Single layers/))
    await h.button('Layers').click()
    await h.page.waitForTimeout(400)
    h.ok('and close', !/Single layers/.test(await h.text()))
  },
}

const browser = await browsers[process.env.BROWSER ?? 'chromium'].launch()
let failures = 0

async function run(name, walk) {
  const lines = []
  const ok = (what, cond, detail = '') => {
    lines.push(`  ${cond ? 'ok  ' : 'FAIL'} ${what}${detail && !cond ? `: ${detail}` : ''}`)
    if (!cond) failures++
  }
  const ctx = await browser.newContext(name.startsWith('phone') ? PHONE : DESKTOP)
  const page = await ctx.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => ok(`no error in the page (${String(e).slice(0, 160)})`, false))
  const box = page.locator('[role="combobox"]').first()
  const h = {
    page,
    ok,
    button: (n) => page.getByRole('button', { name: n, exact: true }).first(),
    text: () => page.evaluate(() => document.body.innerText),
    heading: () => page.locator('h2').first().innerText(),
    year: async () => Number(await page.locator('[aria-label="Timeline year"]').inputValue()),
    goto: async (path) => {
      await page.goto(BASE + path, { waitUntil: 'load', timeout: 60000 })
      // the names of the cities come last; a link may leave them out
      if (!/layers=|story=/.test(path))
        await page.locator('.city-label').first().waitFor({ state: 'attached', timeout: 30000 })
      await page.waitForTimeout(1500)
    },
    search: async (q) => {
      await box.click()
      await box.fill(q)
      // the big list loads with the first search: read the rows once they have
      // stood still for a second, with something in them
      const rows = page.locator('[role="option"]')
      let [seen, since] = ['', Date.now()]
      for (const end = Date.now() + 15000; Date.now() < end; await page.waitForTimeout(100)) {
        const now = (await rows.allInnerTexts()).join()
        if (now !== seen) [seen, since] = [now, Date.now()]
        if (seen && Date.now() - since > 1000) break
      }
      return rows.allInnerTexts()
    },
    searchAndPick: async (q) => {
      const rows = await h.search(q)
      await page.locator('[role="option"]').first().click()
      return rows
    },
    waitForText: (re) =>
      page
        .waitForFunction(
          ([s, f]) => new RegExp(s, f).test(document.body.innerText),
          [re.source, re.flags],
        )
        .then(
          () => true,
          () => false,
        ),
    waitForUrl: (re) =>
      page.waitForURL(re).then(
        () => true,
        () => false,
      ),
    /** the middle of the part of the map that can be seen, as the address tells it */
    view: () => {
      const q = new URL(page.url()).searchParams
      return { lat: Number(q.get('lat')), lng: Number(q.get('lng')), z: Number(q.get('z')) }
    },
    /** the dot stands right under its name */
    clickCity: async (city) => {
      const label = page.locator('.city-label', { hasText: new RegExp(`^${city}$`) }).first()
      const b = await label.boundingBox()
      const [x, y] = [b.x + b.width / 2, b.y + b.height + 8]
      if (name.startsWith('phone')) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
    },
    sheet: () => page.getByRole('region', { name: 'Timeline and details' }).boundingBox(),
    drag: async (from, to) => {
      await page.mouse.move(195, from)
      await page.mouse.down()
      await page.mouse.move(195, (from + to) / 2, { steps: 6 })
      await page.mouse.move(195, to, { steps: 6 })
      await page.mouse.up()
      await page.waitForTimeout(500)
    },
  }
  try {
    await walk(h)
  } catch (err) {
    ok(`crashed: ${err.message.split('\n')[0].slice(0, 160)}`, false)
  }
  await ctx.close()
  console.log([name, ...lines].join('\n'))
}

const queue = Object.entries(journeys).filter(([name]) => name.includes(ONLY))
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await run(...next)
  }),
)
await browser.close()
console.log(failures ? `\n${failures} failed` : '\nall journeys pass')
process.exit(failures ? 1 : 0)
