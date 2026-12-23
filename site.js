// Events come from the Refuge Database. If it cannot be reached, visitors are sent to the chapters on Discord.
const DATABASE = 'https://db.refugelarp.org'
const CHAPTERS = [
  { id: 1, name: 'Boise', website: 'https://www.refugelarpboise.com', discord: 'https://discord.gg/XsjUsgZ77Y' },
  { id: 2, name: 'Calgary', website: 'https://www.refugelarpcalgary.ca', discord: 'https://discord.gg/dDEGwbeEHh' },
  { id: 4, name: 'Edmonton', website: 'https://www.refugelarpedmonton.ca', discord: 'https://discord.gg/fvReGmkMz6' },
  { id: 5, name: 'Oregon City', website: 'https://www.refugelarporegoncity.com', discord: 'https://discord.gg/SmyD8DsQ4J' },
  { id: 6, name: 'Salt Lake', website: 'https://www.refugelarpsaltlake.com', discord: 'https://discord.gg/JuJqzUMW9S' },
  { id: 7, name: 'San Francisco', website: 'https://www.refugelarpsanfransico.com', discord: 'https://discord.gg/2D8rESwUkn' },
  { id: 8, name: 'Seattle', website: 'https://www.refugelarpseattle.com', discord: 'https://discord.gg/BeQHb9h9wC' }
]
// Used until the feed includes campaign names. An unknown campaign shows the event's own name.
const CAMPAIGNS = { 53: 'Terranox', 86: 'Arantir', 91: 'Thevran', 92: 'Thevran', 94: 'City of the Fallen', 99: 'Alasta', 100: 'Fool’s Paradise' }

const q = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const motion = matchMedia('(prefers-reduced-motion: no-preference)').matches
const slug = name => name.toLowerCase().replaceAll(' ', '-')

function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag)
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value))
  node.append(...children)
  return node
}

// Dates are plain calendar days, so they are read as UTC and never shift with the visitor's time zone.
const day = iso => new Date(`${iso}T00:00:00Z`)
const month = date => date.toLocaleString('en', { month: 'short', timeZone: 'UTC' })
const days = e => e.start_date === e.end_date ? `${day(e.start_date).getUTCDate()}` : `${day(e.start_date).getUTCDate()}–${day(e.end_date).getUTCDate()}`
function when(e) {
  const start = day(e.start_date), end = day(e.end_date)
  return month(start) === month(end) ? `${month(start)} ${days(e)}` : `${month(start)} ${start.getUTCDate()} – ${month(end)} ${end.getUTCDate()}`
}
// Large type is set tight, so a dash between two numbers gets its own spacing.
const spaced = text => text.split(/(?<=\d)(–)(?=\d)/).map(part => part === '–' ? el('span', { class: 'dash' }, part) : part)
const title = e => e.campaign?.name || CAMPAIGNS[e.campaign_id] || e.name
const place = e => (e.city || '').trim() ? [e.city.trim(), (e.state || '').trim()].filter(Boolean).join(', ') : ''
const tentative = e => /tentative/i.test(e.name) ? '. This date is tentative.' : ''
const chapterOf = e => CHAPTERS.find(chapter => chapter.id === e.chapter_id)

function upcoming(list) {
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  const unique = new Map(list.map(e => [e.id, e]))
  return [...unique.values()]
    .filter(e => e.end_date >= today && chapterOf(e) && !/cancel/i.test(e.name))
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
}

async function read(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw new Error(`Events: ${response.status}`)
  return (await response.json()).data
}

async function loadEvents() {
  const year = new Date().getFullYear(), feed = document.body.dataset.events
  return upcoming((await Promise.all([year, year + 1].map(y => read(`${feed}?year=${y}`)))).flat())
}

function showNext(e) {
  const band = q('.band.next')
  if (!band) return
  if (!e) return band.remove()
  band.classList.add('ready')
  band.href = `${DATABASE}/events/${e.id}`
  band.replaceChildren(el('span', {}, 'Next event'), el('strong', {}, title(e)), el('b', {}, ...spaced(when(e))),
    el('em', {}, `${chapterOf(e).name} chapter${place(e) ? ` in ${place(e)}` : ''}${tentative(e)}`))
}

function showNoEvents(message) {
  q('#season-title + .arrow').remove()
  q('.season table').replaceWith(el('div', { class: 'no-events' }, el('p', {}, message),
    el('ul', {}, ...CHAPTERS.map(chapter => el('li', {}, el('a', { href: chapter.discord }, `${chapter.name} Discord`))))))
}

// hold.js uses these heights the next time the page opens.
function keepHeights() {
  const heights = ['.band.next', '.season table'].map(selector => q(selector).getBoundingClientRect().height)
  try { localStorage.setItem(`event-heights-${innerWidth}`, JSON.stringify(heights)) } catch { /* Storage is off. */ }
}

function showSeason(events) {
  const months = [...new Set(events.map(e => e.start_date.slice(0, 7)))].slice(0, 12)
  const years = [...new Set(months.map(m => m.slice(0, 4)))]
  if (!months.length || !q('.season table')) return
  q('#season-title').replaceChildren(...spaced(`${years.join('–')} season`))
  const head = el('tr', {}, el('th', { scope: 'col' }, 'Chapter'), ...months.map(m => el('th', { scope: 'col' }, month(day(`${m}-01`)))))
  const rows = CHAPTERS.filter(chapter => events.some(e => e.chapter_id === chapter.id)).map(chapter =>
    el('tr', {}, el('th', { scope: 'row' }, el('a', { href: chapter.website }, chapter.name)), ...months.map(m =>
      el('td', {}, ...events.filter(e => e.chapter_id === chapter.id && e.start_date.startsWith(m)).map(e => {
        const label = [title(e), when(e), place(e)].filter(Boolean).join(', ')
        return el('a', { href: `${DATABASE}/events/${e.id}`, title: label, 'aria-label': label },
          el('b', {}, ...spaced(days(e))), el('span', { class: 'mo' }, month(day(e.start_date))))
      })))))
  q('.season table').replaceChildren(el('thead', {}, head), el('tbody', {}, ...rows))
  all('.season td a').forEach((cell, i) => cell.style.setProperty('--i', i))
  keepHeights()
}

// First event pane. Its state is in the address: #plan or #plan/seattle.
function setUpPlan(events, loaded) {
  const nextFor = chapter => events.find(e => e.chapter_id === chapter.id)
  const fallback = events[0] ? chapterOf(events[0]) : CHAPTERS[0]
  let shown = null
  q('.plan-chapters').replaceChildren(...CHAPTERS.map(chapter => {
    const button = el('button', { type: 'button', 'data-chapter': slug(chapter.name) }, chapter.name)
    button.addEventListener('click', () => { history.replaceState(null, '', `#plan/${slug(chapter.name)}`); choose(chapter) })
    return button
  }))

  function choose(chapter) {
    if (shown === chapter) return
    shown = chapter
    all('.plan-chapters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.chapter === slug(chapter.name)))
    const e = nextFor(chapter)
    const links = [el('a', { href: chapter.discord }, `Ask ${chapter.name} on Discord`), el('a', { href: chapter.website }, 'Chapter website')]
    if (e) links.push(el('a', { href: `${DATABASE}/events/${e.id}` }, 'Event details'))
    const where = e && [title(e), place(e) && `in ${place(e)}`].filter(Boolean).join(' ')
    q('.plan-event').replaceChildren(
      el('b', {}, ...(e ? spaced(when(e)) : [loaded ? 'No dates yet' : 'Ask for dates'])),
      el('p', {}, e ? `${where}${tentative(e)}` : loaded ? `${chapter.name} has no upcoming events listed.` : `Sorry, we can’t load our events right now. The ${chapter.name} chapter can give you its next date on Discord.`),
      el('div', { class: 'go' }, ...links))
  }

  function sync() {
    const open = /^#plan(\/|$)/.test(location.hash), root = document.documentElement
    if (open) choose(CHAPTERS.find(c => slug(c.name) === location.hash.split('/')[1]) || shown || fallback)
    if (open === root.classList.contains('planning')) return
    const change = () => {
      root.classList.toggle('planning', open)
      scrollTo({ top: 0, behavior: 'instant' })
      ;(open ? q('#plan-title') : q('.plan-card')).focus({ preventScroll: true })
    }
    document.startViewTransition && motion ? document.startViewTransition(change) : change()
  }

  all('a[href="#plan"], .plan-close').forEach(link => link.addEventListener('click', event => {
    event.preventDefault()
    history.pushState(null, '', link.matches('.plan-close') ? location.pathname + location.search : '#plan')
    sync()
  }))
  addEventListener('popstate', sync)
  sync()
}

function setUpPhotos() {
  const tiles = all('.tile'), box = q('#photo-dialog'), large = q('#photo-large')
  let current = 0
  const show = i => {
    current = (i + tiles.length) % tiles.length
    large.src = tiles[current].querySelector('img').src
    large.alt = tiles[current].getAttribute('aria-label').replace('Enlarge photo: ', '')
  }
  tiles.forEach((tile, i) => tile.addEventListener('click', () => { show(i); box.showModal() }))
  q('#photo-prev').addEventListener('click', () => show(current - 1))
  q('#photo-next').addEventListener('click', () => show(current + 1))
  q('#photo-close').addEventListener('click', () => box.close())
  box.addEventListener('click', event => { if (event.target === box) box.close() })
  box.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(current - 1)
    if (event.key === 'ArrowRight') show(current + 1)
  })
}

// Species can be narrowed by how much make-up they need. The choice is in the address: ?look=Light+make-up
function setUpSpecies() {
  const group = q('.looks')
  if (!group) return
  const buttons = [...group.children]
  const show = look => {
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.look === look))
    all('.species details').forEach(item => { item.hidden = Boolean(look) && item.dataset.look !== look })
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    const url = new URL(location.href), look = button.dataset.look
    look ? url.searchParams.set('look', look) : url.searchParams.delete('look')
    history.replaceState(null, '', url)
    show(look)
  }))
  const asked = new URLSearchParams(location.search).get('look')
  show(buttons.some(b => b.dataset.look === asked) ? asked : '')
  group.hidden = false
}

// Ticked items stay ticked on this device.
function setUpPacking() {
  const boxes = all('.pack input'), key = 'refuge-packing'
  if (!boxes.length) return
  let packed = []
  try { packed = JSON.parse(localStorage.getItem(key)) || [] } catch { /* storage is off */ }
  boxes.forEach(box => {
    const name = box.parentElement.textContent
    box.checked = packed.includes(name)
    box.addEventListener('change', () => {
      try { localStorage.setItem(key, JSON.stringify(boxes.filter(b => b.checked).map(b => b.parentElement.textContent))) } catch { /* storage is off */ }
    })
  })
}

// Photos lean with the pointer, the crest turns with the scroll, photos rise in once.
function setUpMotion() {
  const root = document.documentElement
  root.classList.add('js')
  all('.ph, .arch').forEach(frame => {
    frame.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return
      const box = frame.getBoundingClientRect()
      frame.style.setProperty('--x', ((event.clientX - box.left) / box.width * 2 - 1).toFixed(2))
      frame.style.setProperty('--y', ((event.clientY - box.top) / box.height * 2 - 1).toFixed(2))
    })
    frame.addEventListener('pointerleave', () => ['--x', '--y'].forEach(name => frame.style.removeProperty(name)))
  })
  addEventListener('scroll', () => requestAnimationFrame(() => root.style.setProperty('--turn', (scrollY / 18).toFixed(1))), { passive: true })
  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('in'); seen.unobserve(entry.target) }
  }), { threshold: 0.12 })
  all('.mosaic .ph, .flip .arch').forEach(item => {
    item.classList.add('reveal')
    item.style.setProperty('--i', [...item.parentElement.children].indexOf(item))
    seen.observe(item)
  })
}

setUpSpecies()
setUpPacking()
if (q('#photo-dialog')) setUpPhotos()
if (motion) setUpMotion()
if (q('.season')) {
  loadEvents().catch(() => null).then(loaded => {
    const events = loaded || []
    showNext(events[0])
    if (events.length) showSeason(events)
    else showNoEvents(`${loaded ? 'There are no upcoming events listed right now.' : 'Sorry, we can’t load our events right now.'} Ask your nearest chapter on Discord for its latest dates.`)
    if (q('.plan')) setUpPlan(events, Boolean(loaded))
  })
}
